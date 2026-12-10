'use strict';
/**
 * auth-server/src/index.js
 *
 * Simuleert het VECOZO nID OAuth 2.0 Authorization Server.
 * Gebruikt in het iWlz netwerkmodel voor lokale ontwikkeling.
 *
 * Endpoints:
 *   POST /token                    — Client Credentials grant (nID)
 *   GET  /.well-known/jwks.json    — JWKS publieke sleutels
 *   POST /introspect               — Token decoder (developer portal)
 *   GET  /health                   — Docker healthcheck
 */

const express = require('express');
const crypto  = require('crypto');
const { jwtVerify, decodeJwt, decodeProtectedHeader } = require('jose');
const winston = require('winston');

const { issueToken, NESTED_SECRET } = require('./token');
const { jwk, publicKey } = require('./keys');
const VERIFY_KEY        = crypto.createPublicKey(publicKey);
const NESTED_VERIFY_KEY = new TextEncoder().encode(NESTED_SECRET);
const { emitInspector }  = require('./inspector');
const { tracingMiddleware } = require('./tracing');
const { extractSourceComponent } = require('./source-component');

const app  = express();
const PORT = process.env.PORT || 4002;

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
// Express 5 laat req.body undefined zonder (JSON-)body; {} houdt het Express 4-gedrag vast.
app.use((req, _res, next) => { req.body ??= {}; next(); });

// RFC0022a §3.1.2 — X-B3-TraceId en X-B3-SpanId extraheren of genereren
app.use(tracingMiddleware);

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(({ timestamp, level, message, ...meta }) =>
      `${timestamp} [${level.toUpperCase()}] [auth-server] ${message}${Object.keys(meta).length ? ' ' + JSON.stringify(meta) : ''}`
    )
  ),
  transports: [new winston.transports.Console()],
});

// ─── Bekende dev-clients ──────────────────────────────────────────────────────
// In productie: client registratie in database of extern registry.
//
// `opa-pdp-service` is de client-identiteit waarmee OPA-Rego-policies via de
// drietraps-pip_lookup-keten (adresboek → auth-server → PEP) tokens aanvragen
// voor cross-register-attributenraadpleging (RFC0052 versie-B §6.3). De client
// gebruikt de client-credentials-flow en krijgt een JWT met
// `organization_type: "PDP_SERVICE"` (ITEM-0048 AC-B1).
const DEV_CLIENTS = new Set([
  'zorgaanbieder-portaal',
  'indicatieregister',
  'bemiddelingsregister',
  'opa-pdp-service',
]);

// In productie: client_secret verificatie tegen hash in database.
// In dev: alleen client_id-controle, secret blijft beschikbaar voor de
// drietraps-pip_lookup-keten (OPA → auth-server → PEP).
const OPA_PDP_CLIENT_SECRET = process.env.OPA_PDP_CLIENT_SECRET || 'opa_pdp_secret_dev';

// ─── Scope-validatie (afsprakenstelsel + RFC0014 §4.1.2) ─────────────────────
// Whitelist van geldige scopes. Het afsprakenstelsel hanteert :create-scopes
// alléén voor notificaties en meldingen — register-mutations gaan niet via
// PEP. RFC0014 noemt nog een bemiddeling:create-scope, maar het afspraken-
// stelsel (leidend) doet dat niet. Daarom alleen :read-scopes op registers.
const VALID_SCOPES = new Set([
  'registers/wlzindicatieregister/indicaties/indicatie:read',
  'registers/wlzbemiddelingsregister/bemiddelingen/bemiddeling:read',
  'registers/wlzleveringsregister/leveringen/levering:read',
  'organisaties/zorgkantoor/notificaties/notificatie:create',
  'organisaties/zorgaanbieder/notificaties/notificatie:create',
  'organisaties/zorgkantoor/meldingen/melding:create',
  'organisaties/zorgaanbieder/meldingen/melding:create',
  'organisaties/indicatieorgaan/meldingen/melding:create',
]);

// Register-prefix per scope: bepaalt bij welk register een scope hoort.
function registerVoorScope(scope) {
  if (scope.startsWith('registers/wlzindicatieregister'))   return 'indicatieregister';
  if (scope.startsWith('registers/wlzbemiddelingsregister')) return 'bemiddelingsregister';
  if (scope.startsWith('registers/wlzleveringsregister'))    return 'leveringsregister';
  return null; // notificatie/melding scopes zijn niet register-gebonden
}

/**
 * Valideert de aangevraagde scopes conform RFC0014 §4.1.2:
 *   1. Lege scope → 400 invalid_scope
 *   2. Onbekende scope → 400 Access denied, invalid scope
 *   3. Scopes van meerdere registers in één token → 400 (audience kan maar één register zijn)
 *   4. Register-scopes gecombineerd met notificatie-scopes → 400
 *
 * @returns {{ ok: boolean, error?: string }}
 */
function validateScopeRequest(scopes) {
  if (!scopes || scopes.length === 0) {
    return { ok: false, error: 'Invalid scope' };
  }

  for (const s of scopes) {
    if (!VALID_SCOPES.has(s)) {
      return { ok: false, error: 'Access denied, invalid scope' };
    }
  }

  const registerScopes    = scopes.filter(s => s.startsWith('registers/'));
  const notificatieScopes = scopes.filter(s => s.startsWith('organisaties/'));

  // Register-scopes en notificatie-scopes mogen niet in hetzelfde token
  if (registerScopes.length > 0 && notificatieScopes.length > 0) {
    return { ok: false, error: 'Access denied, invalid scope' };
  }

  // Scopes van meerdere registers mogen niet in hetzelfde token (audience is één URL)
  const registers = new Set(registerScopes.map(registerVoorScope).filter(Boolean));
  if (registers.size > 1) {
    return { ok: false, error: 'Access denied, invalid scope' };
  }

  return { ok: true };
}

function authenticateClient(req) {
  // Accept via header (dev portaal), of via body (standaard OAuth)
  const clientId = req.headers['x-client-id'] || req.body.client_id;
  if (!clientId) return null;
  // In dev: geen secret-verificatie — elke bekende client mag tokens aanvragen
  // In productie: client_secret controleren tegen hash in database
  if (DEV_CLIENTS.has(clientId)) return clientId;
  // Onbekende clients ook accepteren in dev
  return clientId;
}

// ─── Inspector helpers ────────────────────────────────────────────────────────

/**
 * Leid het inspector flow-type af uit de aangevraagde scopes als fallback.
 * X-Inspector-Flow header heeft altijd voorrang (meegegeven door caller).
 */
function flowTypeFromScopes(scopes, subjectSub) {
  if (!scopes || scopes.length === 0) return 'raadpleging';
  const s = scopes[0];
  if (s.startsWith('organisaties/') && s.includes('notificaties')) {
    // Type uitsluitend bepaald op basis van afzender (subjectSub):
    // - kvk: → CIZ is afzender → notificatie_ciz
    // - uzovi: → ZK/BR is afzender → notificatie_br
    // - agbcode: → ZA/LR is afzender → notificatie_lr (Fase 5)
    if (subjectSub && subjectSub.startsWith('kvk:'))      return 'notificatie_ciz';
    if (subjectSub && subjectSub.startsWith('uzovi:'))    return 'notificatie_br';
    if (subjectSub && subjectSub.startsWith('agbcode:'))  return 'notificatie_lr';
    return 'raadpleging'; // subjectSub onbekend — geen aanname
  }
  return 'raadpleging';
}

// traceId en spanId worden gezet door tracingMiddleware (RFC0022a §3.1.2).
// flowType is inspector-specifiek en wordt hier lokaal uitgelezen.
function traceFromReq(req) {
  return {
    traceId:  req.trace.traceId,
    spanId:   req.trace.spanId,
    flowType: req.headers['x-inspector-flow'] || null, // null → afleiden uit scopes
  };
}

// Voegt sourceComponent toe aan data wanneer X-Source-Component-header
// aanwezig is. Wordt door OPA's helpers.rego-PIP-keten meegegeven zodat de
// Live Inspector de afzender (OPA) kan tonen i.p.v. "?".
function withSourceComponent(data, req) {
  const sc = extractSourceComponent(req);
  if (sc === undefined) return data;
  return { ...data, sourceComponent: sc };
}

// ─── POST /token ──────────────────────────────────────────────────────────────
// OAuth 2.0 Client Credentials grant met nID uitbreiding
//
// Standaard request (portaal vraagt token voor zichzelf):
//   grant_type=client_credentials
//   scope=registers/wlzindicatieregister/indicaties/indicatie:read
//   audience=http://indicatieregister:4001/graphql
//
// nID actor-request (portaal vraagt token namens partij):
//   grant_type=client_credentials
//   scope=...
//   audience=...
//   access_token={ sub: "uzovi:5509" }   (JSON body field)
//
app.post('/token', async (req, res) => {
  const trace    = traceFromReq(req);
  const clientId = authenticateClient(req);
  if (!clientId) {
    return res.status(401).json({ error: 'invalid_client', error_description: 'Client niet herkend' });
  }

  const { grant_type, scope, audience } = req.body;
  // expires_in: optioneel veld — developer portaal kan langere TTL aanvragen (max 3600 conform RFC0014 §4.1)
  const requestedTtl = req.body.expires_in ? parseInt(req.body.expires_in) : null;

  if (grant_type !== 'client_credentials') {
    return res.status(400).json({ error: 'unsupported_grant_type' });
  }

  // Bepaal subject: portaal zelf of namens een partij (actor-request)
  let subjectSub;

  if (req.body.access_token) {
    // Actor-request: portaal vraagt token namens partij
    // access_token kan als string of als JSON-object meekomen
    let actorToken = req.body.access_token;
    if (typeof actorToken === 'string') {
      try { actorToken = JSON.parse(actorToken); } catch { /* string sub */ }
    }
    subjectSub = typeof actorToken === 'object' ? actorToken.sub : actorToken;
  } else {
    // Portaal-token: sub = clientId
    subjectSub = clientId;
  }

  // ── Scope-validatie (RFC0014 §4.1.2) ──
  const scopes    = scope ? scope.split(' ').filter(Boolean) : [];
  const flowType  = trace.flowType || flowTypeFromScopes(scopes, subjectSub);
  const scopeCheck = validateScopeRequest(scopes);

  // emit: ontvangen
  emitInspector({
    traceId: trace.traceId, spanId: trace.spanId,
    component: 'auth', fase: 'request', type: flowType, stap: 'ontvangen',
    data: withSourceComponent({
      clientId,
      grantType: grant_type,
      scopes,
      audience: audience || null,
      actorSub: subjectSub !== clientId ? subjectSub : null,
      headers:      req.headers,
      request_body: {
        grant_type,
        scope: scope || null,
        audience: audience || null,
        client_id: req.body.client_id || null,
        access_token: req.body.access_token || null,
      },
    }, req),
  });

  if (!scopeCheck.ok) {
    logger.warn('Token geweigerd: ongeldige scope', { clientId, scope, error: scopeCheck.error });
    emitInspector({
      traceId: trace.traceId, spanId: trace.spanId,
      component: 'auth', fase: 'error', type: flowType, stap: 'geweigerd',
      data: withSourceComponent({ error: 'invalid_scope', errorDescription: scopeCheck.error, clientId, scopes }, req),
    });
    return res.status(400).json({
      error:             'invalid_scope',
      error_description: scopeCheck.error,
    });
  }

  // ── Audience verplicht (RFC0014 §4.1.3) ──
  if (!audience) {
    logger.warn('Token geweigerd: audience ontbreekt', { clientId });
    emitInspector({
      traceId: trace.traceId, spanId: trace.spanId,
      component: 'auth', fase: 'error', type: flowType, stap: 'geweigerd',
      data: withSourceComponent({ error: 'invalid_request', errorDescription: 'audience is required', clientId }, req),
    });
    return res.status(400).json({
      error:             'invalid_request',
      error_description: 'audience is required',
    });
  }

  const tokenObj = await issueToken({ clientId, subjectSub, scopes, audience, ttl: requestedTtl });

  logger.info('Token uitgegeven', { clientId, sub: subjectSub, scopes: scopes.length });

  // emit: token_uitgegeven
  emitInspector({
    traceId: trace.traceId, spanId: trace.spanId,
    component: 'auth', fase: 'response', type: flowType, stap: 'token_uitgegeven',
    data: withSourceComponent({
      clientId,
      sub:       subjectSub,
      scopes,
      audience,
      expiresIn: tokenObj.expires_in,
      response_body: tokenObj,
    }, req),
  });

  res.json(tokenObj);
});

// ─── GET /.well-known/jwks.json ───────────────────────────────────────────────
// JWKS endpoint — jwt.js in IR/BR en OPA halen hier de publieke sleutel op
app.get('/.well-known/jwks.json', (_req, res) => {
  res.json({ keys: [jwk] });
});

// ─── POST /introspect ─────────────────────────────────────────────────────────
// Token inspector voor developer portal
// Decodeert zowel het hoofd-JWT als het nested JWT
app.post('/introspect', async (req, res) => {
  const token = req.body.token;
  if (!token) return res.status(400).json({ error: 'token verplicht' });

  try {
    // Decodeer zonder verificatie voor display-doeleinden
    let decoded;
    try {
      decoded = { header: decodeProtectedHeader(token), payload: decodeJwt(token) };
    } catch {
      return res.status(400).json({ error: 'Ongeldig JWT formaat' });
    }

    let nestedDecoded = null;
    const nestedJwt = decoded.payload?._claim_sources?.localhost?.jwt;
    if (nestedJwt) {
      try {
        nestedDecoded = (await jwtVerify(nestedJwt, NESTED_VERIFY_KEY, { algorithms: ['HS256'] })).payload;
      } catch {
        try { nestedDecoded = decodeJwt(nestedJwt); } catch { nestedDecoded = null; }
      }
    }

    // Probeer ook handtekening te verifiëren
    let verified = false;
    let verifyError = null;
    try {
      await jwtVerify(token, VERIFY_KEY, { algorithms: ['RS256'] });
      verified = true;
    } catch (e) {
      verifyError = e.message;
    }

    res.json({
      header:        decoded.header,
      payload:       decoded.payload,
      nested:        nestedDecoded,
      verified,
      verifyError,
      expiresAt:     decoded.payload.exp ? new Date(decoded.payload.exp * 1000).toISOString() : null,
      isExpired:     decoded.payload.exp ? Date.now() > decoded.payload.exp * 1000 : null,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─── GET /health ──────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'auth-server', issuer: 'auth.nid' });
});

app.listen(PORT, (err) => {
  if (err) throw err; // Express 5: listen-fout (bv. poort bezet) komt hier i.p.v. als exceptie
  logger.info(`nID auth-server gestart op poort ${PORT}`);
  logger.info('JWKS beschikbaar op /.well-known/jwks.json');
});
