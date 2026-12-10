'use strict';
/**
 * pep/src/index.js — iWlz Policy Enforcement Point (Fase 3)
 *
 * De PEP is een Node.js reverse proxy die achter nginx-mtls staat.
 * Hij is het verplichte toegangspunt voor alle register-requests.
 *
 * Verwerkingsvolgorde per request (RFC0014 §6.2):
 *   1. Trace headers extraheren / genereren (RFC0022a)
 *   2. mTLS-verificatie controleren (X-SSL-Client-Verify van nginx)
 *   3. Authorization header aanwezig?            → [10] Unauthorized
 *   4. GraphQL body parseren                     → [07] Invalid Query Syntax
 *   5. Operatienaam extraheren                   → [08] No Operation
 *   6. PDP /decide aanroepen (JWT + register + operatie)
 *      - PDP geeft 401/403 terug                → [10]/[12]/[13]/[14] doorgeven
 *   7. Veldniveau-autorisatie controleren
 *      - Onbevoegd veld in query                → [13] Policy: Access Denied
 *   8. X-Claims header samenstellen uit PDP-beslissing
 *   9. Request doorzetten naar register
 *      - Timeout                                 → [17] Gateway Timeout
 *      - Verbindingsfout                         → [16] Bad Gateway
 *  10. Response van register teruggeven (incl. application/graphql-response+json)
 *
 * Endpoints:
 *   POST /ir/graphql     → Indicatieregister
 *   POST /br/graphql     → Bemiddelingsregister
 *   POST /notificatie    → Notificatie-routing via JWT aud-claim (RFC0014 §4.1.3)
 *   GET  /health
 *
 * Omgevingsvariabelen:
 *   PORT                    (default: 4004)
 *   PDP_URL                 (default: http://pdp:4003)
 *   ADRESBOEK_URL           (default: http://adresboek:4000)
 *   REQUIRE_MTLS            (default: "false" in dev, "true" in prod)
 *   LOG_LEVEL               (default: info)
 *   INSPECTOR_URL           (default: '' — uitgeschakeld als leeg)
 *   INSPECTOR_SECRET        (default: '')
 *   INDICATIEREGISTER_URL   (default: http://indicatieregister:4001/graphql)
 *   BEMIDDELINGSREGISTER_URL (default: http://bemiddelingsregister:3003/graphql)
 *   LEVERINGSREGISTER_URL   (default: http://leveringsregister:3006/graphql)
 *
 * Routing-model voor de register-routes (/ir/graphql, /br/graphql, /lr/graphql):
 *   - PRIMAIR: aud-claim uit het JWT bepaalt de proxy-target (RFC0014 §4.1.3).
 *     De caller heeft `audience=resourceEndpointuri` opgegeven bij de token-aanvraag,
 *     en `bepaalWereldEnTarget` retourneert die (genormaliseerde) audience als proxyTarget.
 *   - Wereld-bepaling voor de PIP-adresboek-override volgt uit een drielaags mechanisme
 *     (zie het ITEM-0166-blok verderop): constante-match op de vier centrale IR/BR-URLs
 *     (fast-path), anders dynamische Set M/S-opzoeking op mock- en sandbox-adresboek
 *     (fallback, in de praktijk voor leverancier-gehoste LR).
 *   - DEFENSE-IN-DEPTH: aud mag NIET naar PEP zelf wijzen (anders ontstaat een recursieve
 *     loop); zie `audWijstNaarPep` in routing.js.
 *
 * Routing-model voor /notificatie:
 *   - aud-claim bepaalt het doel (afzender heeft `audience=resourceEndpointuri` van
 *     portaal/register opgegeven bij token-aanvraag — conform RFC0014 §4.1.3).
 *   - DEFENSE-IN-DEPTH: aud mag NIET naar PEP zelf wijzen (anders ontstaat een
 *     recursieve loop).
 */

const express = require('express');
const fetchClient   = require('./fetch-client');
const logger  = require('./logger');
const { tracingMiddleware, downstreamTraceHeaders } = require('./tracing');
const { extractOperatie }        = require('./gql');
const { buildClaimsHeader }      = require('./claims');
const { proxyRequest }           = require('./proxy');
const { sendError }              = require('./errors');
const { resolveRegisterTarget, resolveMockTarget, audWijstNaarPep } = require('./routing');
const { extractFieldNames }      = require('./field-auth/extract');
const { checkFieldAuthorization } = require('./field-auth/matrix');
const { emitInspector }          = require('./inspector');
const { parseToken, validateScopes } = require('./jwt');
const { extractSourceComponent } = require('./source-component');
const {
  extractAgbUitSub,
  bouwCaptureEntry,
  verstuurCaptureEntry,
} = require('./opvang-capture');
const {
  buildVersieBQueryMessage,
  buildVersieBMutationMessage,
  aggregateVersieBResponse,
} = require('./authzen');

// Mapping van interne register-namen → versie-B-prefix ("br"|"ir"|"lr").
const REGISTER_TO_PREFIX = {
  bemiddelingsregister: 'br',
  indicatieregister:    'ir',
  leveringsregister:    'lr',
};

const app  = express();
const PORT = parseInt(process.env.PORT || '4004');

const PDP_URL       = process.env.PDP_URL       || 'http://pdp:4003';
const ADRESBOEK_URL = process.env.ADRESBOEK_URL || 'http://adresboek:4000';
// ITEM-0071: mock-adresboek-basisURL voor PIP-lookups in mockMode. De PEP
// stuurt deze door als `context.pip_adresboek_url` in het AuthZEN-bericht;
// OPA/helpers.rego gebruikt de override i.p.v. data.iwlz.config.adresboek_url
// zodat de drietraps PIP-keten via het developer-portaal-mock-adresboek loopt.
// Gezet voor wereld=mock én wereld=leverancier (ITEM-0183); echte
// sandbox-register-routes (wereld=sandbox) laten de override weg.
const MOCK_ADRESBOEK_URL = process.env.MOCK_ADRESBOEK_URL ||
  'http://developer-portaal:3010/mock/adresboek';
const REQUIRE_MTLS            = process.env.REQUIRE_MTLS             !== 'false';
const IS_DEV                  = process.env.NODE_ENV !== 'production';

// `resolveRegisterTarget` en `audWijstNaarPep` zijn uitgefactoreerd naar
// `./routing.js` zodat ze unit-testbaar zijn (zie routing.test.js).


// Raw body nodig voor exacte GraphQL doorsturen
app.use(express.json({ limit: '2mb' }));
// Express 5 laat req.body undefined zonder (JSON-)body; {} houdt het Express 4-gedrag vast.
app.use((req, _res, next) => { req.body ??= {}; next(); });
app.use(tracingMiddleware);

// ═══════════════════════════════════════════════════════════════════════
// ITEM-0166 Fase C — Audience-routering + drielaags wereld-bepaling
// ═══════════════════════════════════════════════════════════════════════
// De PEP bepaalt de proxy-target voor register-raadplegingen uit de aud-
// claim van het binnenkomende JWT-token (RFC0014 §4.1.3). Het PIP-
// adresboek volgt uit een drielaags mechanisme:
//
//   Stap 0 — register-afhankelijke skip (BR-routes + /notificatie):
//     Alle BRA- en NTF-regels in opa/policies/rules/ hebben `pip: null`.
//     Voor BR-routes en de notificatie-route doet OPA geen PIP-uitstap;
//     de PEP hoeft de wereld niet te bepalen en stuurt geen
//     `pip_adresboek_url` mee. Deze skip verlaagt de latency én
//     voorkomt onnodige adresboek-aanroepen.
//
//   Stap 1 — constante-match (fast-path, geen adresboek-aanroep):
//     IR en BR zijn architectuur-vast centraal gehost. `resolveRegisterTarget`
//     en `resolveMockTarget` in routing.js leveren de vier bekende
//     centrale register-URLs. Bij een genormaliseerde audience-match
//     bepaalt de PEP de wereld statisch zonder Set M/S op te bouwen.
//     Een toekomstige leverancier-gehoste IR of BR valt automatisch in
//     stap 2 en breekt de aanpak niet.
//
//   Stap 2 — dynamische Set M/S-opzoeking (fallback, uitsluitend bij
//     geen constante-match, in de praktijk alleen leverancier-gehoste
//     LR-adressen): Set M = alle resourceEndpointuri's uit het mock-
//     adresboek (MOCK_ADRESBOEK_URL). Set S = idem sandbox-adresboek
//     (ADRESBOEK_URL). Gecachet met TTL 5 min (AC C6).
//
// De `mockMode`-vlag op `registerHandler` is vervallen (AC C3). Alle
// zes -mock- en -opvang-route-registraties zetten hem niet meer.
// De routes blijven bestaan (AC C7): raadpleger.js POST'et nog naar
// `${pepMockBaseUrl}/${register}-mock/graphql` als HTTP-target. De
// proxy-bestemming volgt onder de nieuwe architectuur uit de audience.
//
// In productie is er één adresboek en is dit tweewerelden-mechanisme
// niet aanwezig. Zie ITEM-0166 voor context.
// ═══════════════════════════════════════════════════════════════════════

/**
 * Normaliseert een audience-URL: vervangt `localhost`/`127.0.0.1` door de
 * hostnaam uit `MOCK_ADRESBOEK_URL` (default `developer-portaal`). Poort
 * en pad blijven ongewijzigd. Analoog aan `vertaalNaarDockerHost` in
 * developer-portaal/src/modus-schakelaar.js (ITEM-0157 Fase B), maar
 * gericht op PEP-inkomend verkeer i.p.v. sandbox-uitgaand.
 *
 * Rationale: leveranciers benaderen de sandbox vaak via
 * `http://localhost:3010`, dus zetten hun token-audience op
 * `http://localhost:3010/mock/br/graphql`. Set M bevat Docker-interne
 * hostnames (`developer-portaal:3010`). Zonder normalisatie mist de
 * Set M-opzoeking op hostnaam-verschil (AC C12).
 */
function _mockAdresboekHostname() {
  try {
    return new URL(MOCK_ADRESBOEK_URL).hostname || 'developer-portaal';
  } catch { return 'developer-portaal'; }
}
// Echte registers vanaf de host (test-adresboek, *Via PEP*): de leverancier
// zet de audience op `http://localhost:<registerpoort>/graphql`, het adres
// waaronder het register op zijn machine bereikbaar is. De PEP vertaalt die
// poort naar de interne register-URL (zelfde bron als de proxy-routing), zodat
// stap 1 van de wereld-bepaling ('sandbox') en de proxy-bestemming kloppen.
// Host-poorten via env (docker-compose geeft ze door); defaults = compose.
function _registerVoorHostPoort(poort, env = process.env) {
  const map = {
    [String(env.IR_HOST_PORT_EXPOSED || '4001')]: 'indicatieregister',
    [String(env.BR_HOST_PORT_EXPOSED || '3003')]: 'bemiddelingsregister',
    [String(env.LR_HOST_PORT_EXPOSED || '3006')]: 'leveringsregister',
  };
  return map[String(poort)] || null;
}

function normaliseertAudience(url, env = process.env) {
  if (typeof url !== 'string' || !url) return url;
  let u;
  try { u = new URL(url); } catch { return url; }
  if (u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') return url;
  const register = u.pathname === '/graphql' ? _registerVoorHostPoort(u.port, env) : null;
  if (register) return resolveRegisterTarget(register, env);
  u.hostname = _mockAdresboekHostname();
  return u.toString();
}

// ─── Set M / Set S cache (AC C6, TTL 5 min) ────────────────────────────
const _adresboekCacheTtlMs = 5 * 60 * 1000;
const _adresboekCache = new Map();  // adresboekUrl → { at:number, set:Set<string> }

// ITEM-0220 — _bouwResourceSet gooit bij fetch-fout in plaats van een lege
// Set te retourneren. Alleen dan kan _resourceSet het verschil zien tussen
// "adresboek heeft echt 0 services" (succesvolle 200 met lege lijst) en
// "adresboek is onbereikbaar" (throw). Voorheen werd elke fout stil
// omgezet in een lege Set, waarna _resourceSet die 5 min cachete →
// 5-min-blackout AUDIENCE_NOT_FOUND op alle IR/LR-routes.
async function _bouwResourceSet(adresboekUrl) {
  const resp = await fetchClient.get(`${adresboekUrl}/services`, { timeout: 2000 });
  const services = resp.data?.electronicServices || [];
  const set = new Set();
  for (const svc of services) {
    for (const r of (svc.systeemrollen || [])) {
      const uri = r.resourceEndpoint?.resourceEndpointuri;
      if (typeof uri === 'string' && uri) set.add(uri);
    }
  }
  return set;
}
// ITEM-0220 — cache-semantiek "stale-op-fout, geen cache bij cold start"
// (optie B uit QA-refinement):
//   * fetch-fout + cached entry aanwezig → stale set teruggeven, cache-entry
//     NIET vervangen. Timestamp bewust NIET ververst: anders zou een
//     langdurige storing telkens als "vers" gelden en zou een herstelde
//     adresboek pas na een verlopen TTL opnieuw bevraagd worden.
//   * fetch-fout + geen cached entry (cold start) → lege set teruggeven
//     ZONDER te cachen, zodat de volgende request opnieuw probeert.
// Elke _resourceSet-aanroep vangt zijn eigen fout af zodat het Promise.all
// in _wereldViaSets een falend mock-adresboek niet aan het sandbox-adresboek
// meesleept.
async function _resourceSet(adresboekUrl) {
  const nu = Date.now();
  const cached = _adresboekCache.get(adresboekUrl);
  if (cached && (nu - cached.at) < _adresboekCacheTtlMs) return cached.set;
  try {
    const set = await _bouwResourceSet(adresboekUrl);
    _adresboekCache.set(adresboekUrl, { at: nu, set });
    return set;
  } catch (err) {
    if (cached) {
      logger.warn(`PEP adresboek-lookup faalde, stale set behouden: ${adresboekUrl}`,
        { error: err.message, stale: true });
      return cached.set;
    }
    logger.warn(`PEP adresboek-lookup faalde, geen stale beschikbaar: ${adresboekUrl}`,
      { error: err.message, stale: false });
    return new Set();
  }
}
function _resetAdresboekCache() { _adresboekCache.clear(); }

// ─── Stap 0: BR/notificatie-skip ───────────────────────────────────────
// BR-routes en /notificatie hebben geen PIP-uitstap (alle BRA- en NTF-
// regels dragen `pip: null` in opa/policies/rules/). De skip wordt
// uitgedrukt op basis van het interne registernaam-parameter dat
// registerHandler krijgt (bemiddelingsregister), niet op het URL-pad.
function _slaWereldBepalingOver(register) {
  return register === 'bemiddelingsregister';
}

// ─── Stap 1: constante-match (fast-path) ───────────────────────────────
// Vergelijkt de genormaliseerde audience met de bekende centrale
// register-URLs. IR en BR zijn architectuur-vast centraal (bevestigd
// door user 2026-07-19). Voor LR geldt: leverancier-gehoste LR-URLs
// (bijv. ref-lr) worden via Set S herkend, maar de sandbox-LR is de
// centrale default voor elke NIET-onboarded AGB — het adresboek lost
// `{AGB}_REGISTER_TST` voor onbekende AGB's dynamisch op naar deze URL
// zonder een persistente entry aan te maken. De audience moet daarom
// audience-vast als 'sandbox' gelden, onafhankelijk van welke
// leverancier-entries er toevallig geregistreerd staan. Zonder deze
// constante valt de sandbox-LR-audience op AUDIENCE_NOT_FOUND zodra
// geen enkele opgeslagen entry meer naar de sandbox-LR wijst.
function _wereldViaConstante(audience) {
  const mockIr = resolveMockTarget('indicatieregister');
  const mockBr = resolveMockTarget('bemiddelingsregister');
  const sbIr   = resolveRegisterTarget('indicatieregister');
  const sbBr   = resolveRegisterTarget('bemiddelingsregister');
  const sbLr   = resolveRegisterTarget('leveringsregister');
  if (audience === mockIr || audience === mockBr) return 'mock';
  if (audience === sbIr || audience === sbBr || audience === sbLr) return 'sandbox';
  return null;
}

// ─── Stap 2: Set M/Set S-opzoeking (fallback) ──────────────────────────
// ITEM-0183 — Set S-hit levert 'leverancier' (was: 'sandbox'). Set M wordt
// eerst gecheckt en blijft 'mock'. De vier centrale IR/BR-URLs worden in
// stap 1 (`_wereldViaConstante`) al als 'sandbox' geclassificeerd; elke
// Set S-hit die stap 1 én Set M doorloopt vertegenwoordigt daarom per
// definitie een leverancier-gehoste LR-audience. Zie ITEM-0183 sectie 3
// voor de structurele verantwoording.
async function _wereldViaSets(audience) {
  const [setM, setS] = await Promise.all([
    _resourceSet(MOCK_ADRESBOEK_URL),
    _resourceSet(ADRESBOEK_URL),
  ]);
  if (setM.has(audience)) return 'mock';
  if (setS.has(audience)) return 'leverancier';
  return null;
}

/**
 * Bepaal de "wereld" (mock|leverancier|sandbox|null) voor een audience-URL
 * via het drielaags mechanisme (AC C4/C5 + ITEM-0183). Retourneert:
 *   { wereld: 'skip',        proxyTarget: <audience> }  — stap 0 (BR/notif)
 *   { wereld: 'mock',        proxyTarget: <audience> }  — stap 1 mock-constante of stap 2 Set M-hit
 *   { wereld: 'sandbox',     proxyTarget: <audience> }  — stap 1 sandbox-constante (centrale IR/BR)
 *   { wereld: 'leverancier', proxyTarget: <audience> }  — stap 2 Set S-hit (leverancier-gehoste LR).
 *       PROXY blijft de leverancier-audience (ref-lr:3106), maar de
 *       register-interne PIP-uitstap (LRA0001/LRA0002) wordt naar het
 *       mock-adresboek gerouteerd — zie de `pipMockUrl`-uitdrukking
 *       verderop en ITEM-0183.
 *   { wereld: null,          proxyTarget: null, error: ... } — stap 2 geen match
 */
async function bepaalWereldEnTarget(register, ruweAudience) {
  const audience = normaliseertAudience(ruweAudience);
  if (_slaWereldBepalingOver(register)) {
    // Stap 0: BR-routes (of andere pip-null-routes) — geen adresboek-lookup.
    return { wereld: 'skip', proxyTarget: audience, audience };
  }
  const constMatch = _wereldViaConstante(audience);
  if (constMatch) {
    return { wereld: constMatch, proxyTarget: audience, audience };
  }
  const setMatch = await _wereldViaSets(audience);
  if (setMatch) {
    return { wereld: setMatch, proxyTarget: audience, audience };
  }
  return {
    wereld: null,
    proxyTarget: null,
    audience,
    error: 'AUDIENCE_NOT_FOUND',
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Extraheer Authorization header uit request.
 * Ondersteunt "Bearer <token>" en raw token strings.
 */
function extractBearerToken(req) {
  const auth = req.headers['authorization'] || req.headers['Authorization'];
  if (!auth) return null;
  return auth.startsWith('Bearer ') ? auth : `Bearer ${auth}`;
}

/**
 * Extraheer de audience (aud) claim uit een JWT token.
 * De aud-claim is de URL van de resource-server (register) — RFC0014 §4.1.3.
 * De JWT payload is het middelste deel (base64url encoded).
 */
function extractAudFromJwt(bearerToken) {
  try {
    const token  = bearerToken.startsWith('Bearer ') ? bearerToken.slice(7) : bearerToken;
    const parts  = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    // aud kan een string of array zijn — neem eerste waarde
    const aud = payload.aud;
    if (!aud) return null;
    return Array.isArray(aud) ? aud[0] : aud;
  } catch {
    return null;
  }
}

/**
 * Extraheert scopes uit JWT payload (zonder verificatie — PDP verifieert al).
 * Gebruikt voor de PEP-eigen scope-register binding check (RFC0014 §6.2 [09]).
 */
function extractScopesFromJwt(bearerToken) {
  try {
    const token   = bearerToken.startsWith('Bearer ') ? bearerToken.slice(7) : bearerToken;
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    return Array.isArray(payload.scopes) ? payload.scopes : [];
  } catch { return []; }
}

/**
 * Extraheert de volledige JWT payload (zonder verificatie — PDP verifieert al).
 * Gebruikt voor inspector events — bevat sub, instantie_type, agb, uzovi, act, scopes etc.
 */
function extractJwtPayload(bearerToken) {
  try {
    const token   = bearerToken.startsWith('Bearer ') ? bearerToken.slice(7) : bearerToken;
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
  } catch { return null; }
}

/**
 * Extraheer relevante request headers voor inspector (zonder Authorization waarde).
 */
function inspectorHeaders(req, bearerToken) {
  return {
    'content-type':    req.headers['content-type']  || null,
    'x-b3-traceid':    req.headers['x-b3-traceid']  || null,
    'x-b3-spanid':     req.headers['x-b3-spanid']   || null,
    'authorization':   bearerToken ? `Bearer [${bearerToken.slice(7, 19)}…]` : null,
  };
}


/**
 * Controleert of de token-scopes het aangeroepen register dekken (RFC0014 §6.2 [09]).
 * Geeft false terug als het token uitsluitend scopes voor een ANDER register bevat.
 *
 * Logica: als er register-scopes aanwezig zijn, moet minstens één scope het
 * verwachte register bevatten. Notificatie/melding-scopes worden genegeerd —
 * die worden afgewezen door de PDP validateScopes (foutcode [14]).
 */
function scopeDektRegister(scopes, register) {
  const registerScopes = scopes.filter(s => s.startsWith('registers/'));
  if (registerScopes.length === 0) return true; // geen register-scopes → PDP bepaalt
  const prefixMap = {
    indicatieregister:    'registers/wlzindicatieregister',
    bemiddelingsregister: 'registers/wlzbemiddelingsregister',
    leveringsregister:    'registers/wlzleveringsregister',
  };
  const prefix = prefixMap[register] || 'registers/wlzbemiddelingsregister';
  return registerScopes.some(s => s.startsWith(prefix));
}

/**
 * Roep PDP /decide aan voor autorisatiebeslissing.
 * Geeft de volledige PDP-respons terug.
 */
async function callPdp({ jwt, register, operatie, context, trace }) {
  try {
    const response = await fetchClient.post(
      `${PDP_URL}/decide`,
      { jwt, register, operatie, context: context || {} },
      {
        headers: {
          'Content-Type': 'application/json',
          ...downstreamTraceHeaders(trace.traceId),
        },
        timeout: 5000,
        validateStatus: () => true,
      }
    );
    return { httpStatus: response.status, body: response.data };
  } catch (err) {
    logger.error('PEP → PDP aanroep mislukt', { error: err.message, traceId: trace.traceId });
    return null; // → [15] interne fout
  }
}

// ─── Middleware: mTLS-verificatie ─────────────────────────────────────────────
/**
 * Nginx zet X-SSL-Client-Verify op SUCCESS als het client-certificaat geldig is.
 * In dev is mTLS optioneel (REQUIRE_MTLS=false).
 */
function mtlsCheck(req, res, next) {
  if (!REQUIRE_MTLS || IS_DEV) return next();
  const verify = req.headers['x-ssl-client-verify'];
  if (verify !== 'SUCCESS') {
    logger.warn('PEP mTLS: ongeldig of ontbrekend client-certificaat', {
      verify, ip: req.ip, traceId: req.trace?.traceId,
    });
    return sendError(res, 'INVALID_CLIENT_CERTIFICATE',
      'Client-certificaat ontbreekt of is ongeldig', req.trace);
  }
  next();
}

// ─── Kern: register-handler ───────────────────────────────────────────────────
/**
 * Verwerkt een GraphQL request voor een specifiek register.
 *
 * ITEM-0166 Fase C — De proxy-target komt UIT DE AUDIENCE-CLAIM van het
 * binnenkomende JWT-token (RFC0014 §4.1.3), niet meer uit het URL-pad.
 * De `mockMode`-vlag is vervallen. Het PIP-adresboek wordt bepaald via
 * het drielaags mechanisme (`bepaalWereldEnTarget`). Zie de sectie
 * hierboven voor de drielaags beschrijving.
 *
 * @param {string}  register        — 'indicatieregister' | 'bemiddelingsregister' | 'leveringsregister'
 * @param {object}  [opties]
 * @param {string}  [opties.captureHookUrl] — additief opvang-hook (ITEM-0077 Fase 2)
 */
function registerHandler(register, opties = {}) {
  // ITEM-0077 Fase 2 — Opvang-route capture-hook (additief).
  // Wanneer een string-URL meegegeven wordt, vuurt de handler ná ontvangst
  // van de proxy-response (en vóór terugsturen naar de client) een fire-and-
  // forget POST naar die URL af met `{ agb, register, request, response,
  // capturedAt }`. Alleen de `/br-opvang/graphql`, `/ir-opvang/graphql`,
  // `/lr-opvang/graphql`-routes zetten de hook in de thin-slice.
  const captureHookUrl = typeof opties.captureHookUrl === 'string'
    ? opties.captureHookUrl
    : null;
  return async (req, res) => {
    const trace = req.trace;
    // ITEM-0058 Fase C — herkomst-tag uit X-Source-Component-header lezen.
    // Bij PIP-calls (OPA → PEP) is dit `'opa'`; bij portaal-flows is het undefined.
    // De waarde wordt opgenomen in inspector-events EN doorgegeven aan downstream
    // calls (PEP→PDP, PEP→register) via `downstreamTraceHeaders` zodat de hele
    // PIP-sub-keten als één geheel zichtbaar is in de Live Inspector.
    const sourceComponent = extractSourceComponent(req);

    // ── Inspector: inkomend request ──
    emitInspector({
      traceId:   trace.traceId,
      spanId:    trace.spanId,
      component: 'pep',
      fase:      'request',
      type:      'raadpleging',
      stap:      'ontvangen',
      data: {
        register,
        operatie:  null, // nog niet geëxtraheerd
        variables: req.body?.variables || {},
        query:     req.body?.query     || null,
        ip:        req.ip,
        headers:   inspectorHeaders(req, req.headers['authorization'] || req.headers['Authorization']),
        ...(sourceComponent ? { sourceComponent } : {}),
      },
    });

    try {
      // ── 1. Authorization header ──
      const bearerToken = extractBearerToken(req);
      if (!bearerToken) {
        logger.warn('PEP: Authorization header ontbreekt', { register, traceId: trace.traceId });
        emitInspector({ traceId: trace.traceId, spanId: trace.spanId, component: 'pep',
          fase: 'error', type: 'raadpleging', stap: 'auth_header',
          data: { register, foutcode: '[10]', reden: 'Authorization header ontbreekt' } });
        return sendError(res, 'UNAUTHORIZED', 'Authorization header ontbreekt', trace);
      }

      // ── 2. targetUrl bepalen via aud-claim (ITEM-0166 Fase C) ──
      // De proxy-target komt uit de aud-claim van het binnenkomende
      // JWT-token (RFC0014 §4.1.3). Het drielaags mechanisme bepaalt
      // parallel de "wereld" (mock|sandbox|skip) voor het PIP-adresboek.
      // Zie de sectie "Audience-routering + drielaags wereld-bepaling"
      // hierboven voor de volledige beslissingsstructuur.
      const audClaimRaw = extractAudFromJwt(bearerToken);
      if (!audClaimRaw) {
        logger.warn('PEP: geen aud-claim in JWT', { register, traceId: trace.traceId });
        return sendError(res, 'UNAUTHORIZED',
          'JWT bevat geen aud-claim (RFC0014 §4.1.3 vereist audience = resource-URL)', trace);
      }
      const wereldUit = await bepaalWereldEnTarget(register, audClaimRaw);
      if (wereldUit.error === 'AUDIENCE_NOT_FOUND') {
        logger.warn('PEP: audience niet gevonden in mock- of sandbox-adresboek', {
          register, audience: wereldUit.audience, traceId: trace.traceId,
        });
        emitInspector({ traceId: trace.traceId, spanId: trace.spanId, component: 'pep',
          fase: 'error', type: 'raadpleging', stap: 'audience_not_found',
          data: { register, audience: wereldUit.audience, foutcode: 'AUDIENCE_NOT_FOUND' } });
        return sendError(res, 'UNAUTHORIZED',
          `Audience '${wereldUit.audience}' komt niet voor in het mock- of sandbox-adresboek`, trace);
      }
      const audience  = wereldUit.audience;      // genormaliseerd, aud-claim uit token
      const targetUrl = wereldUit.proxyTarget;   // proxy-doel (= audience)
      const wereld    = wereldUit.wereld;        // 'mock' | 'leverancier' | 'sandbox' | 'skip'
      logger.debug('PEP targetUrl via aud-claim', {
        register, targetUrl, audience, wereld, traceId: trace.traceId,
      });

      // ── Inspector: JWT + targetUrl bekend ──
      const jwtPayload = extractJwtPayload(bearerToken);
      emitInspector({
        traceId:   trace.traceId,
        spanId:    trace.spanId,
        component: 'pep',
        fase:      'stap',
        type:      'raadpleging',
        stap:      'jwt_parsed',
        data: {
          register,
          targetUrl,
          scopes:         extractScopesFromJwt(bearerToken),
          instantie_type: jwtPayload?.instantie_type || null,
          sub:            jwtPayload?.sub             || null,
          act:            jwtPayload?.act             || null,
          aud:            jwtPayload?.aud             || null,
          exp:            jwtPayload?.exp             || null,
          client_id:      jwtPayload?.client_id       || null,
          jwt_payload:    jwtPayload,
        },
      });

      // ── Scope-register binding (RFC0014 §6.2 [09]) ──
      // Controleer of de token-scopes het huidige register dekken.
      // Voorkomt dat een BR-token gebruikt wordt op het IR-endpoint en vice versa.
      const tokenScopes = extractScopesFromJwt(bearerToken);
      if (!scopeDektRegister(tokenScopes, register)) {
        logger.warn('PEP: scope dekt register niet', {
          register, tokenScopes, traceId: trace.traceId,
        });
        emitInspector({ traceId: trace.traceId, spanId: trace.spanId, component: 'pep',
          fase: 'error', type: 'raadpleging', stap: 'scope_check',
          data: { register, foutcode: '[09]', scopes: tokenScopes } });
        return sendError(res, 'INVALID_SCOPE',
          `Token-scope dekt register '${register}' niet`, trace);
      }

      const body = req.body;
      if (!body || !body.query) {
        return sendError(res, 'NO_OPERATION', 'GraphQL query ontbreekt', trace);
      }

      const gqlResult = extractOperatie(body);
      if (!gqlResult.ok) {
        if (gqlResult.error && gqlResult.error.includes('syntax')) {
          return sendError(res, 'INVALID_QUERY_SYNTAX', gqlResult.error, trace);
        }
        return sendError(res, 'NO_OPERATION', gqlResult.error, trace);
      }

      const operatie = gqlResult.operatie;
      logger.debug('PEP request', { register, operatie, traceId: trace.traceId });

      // ── 3. PDP aanroepen ──
      // Inspector: PDP-aanroep starten
      emitInspector({
        traceId:   trace.traceId,
        spanId:    trace.spanId,
        component: 'pep',
        fase:      'stap',
        type:      'raadpleging',
        stap:      'pdp_aanroep',
        data: {
          register,
          operatie,
          variables:    req.body.variables || {},
          query:        req.body.query     || null,
          pdp_url:      `${PDP_URL}/decide`,
          pdp_headers:  { 'content-type': 'application/json', 'x-b3-traceid': trace.traceId },
          ...(sourceComponent ? { sourceComponent } : {}),
        },
      });

      // ── PDP-flow: RFC0052 versie-B boxcar via /access/v1/evaluation ──
      // 1. JWT parsen om claims te verkrijgen voor subject-bouw.
      const claims = await parseToken(bearerToken);
      if (!claims) {
        emitInspector({ traceId: trace.traceId, spanId: trace.spanId, component: 'pep',
          fase: 'error', type: 'raadpleging', stap: 'jwt_invalid',
          data: { register, operatie, foutcode: '[10]' } });
        return sendError(res, 'UNAUTHORIZED', 'JWT ongeldig of ontbreekt', trace);
      }
      if (!claims.rol) {
        return sendError(res, 'POLICY_ACCESS_DENIED', 'Rol niet bepaalbaar uit token', trace);
      }

      // 2. Scope-validatie (RFC0014 §6.2 [14])
      //    en niet-versie-B operaties. Versie-B audit blijft via OPA.
      const scopeCheck = validateScopes(claims.scopes, register, operatie);
      if (!scopeCheck.ok && claims.nid_token) {
        emitInspector({ traceId: trace.traceId, spanId: trace.spanId, component: 'pep',
          fase: 'error', type: 'raadpleging', stap: 'scope_mismatch',
          data: { register, operatie, foutcode: '[14]', reden: scopeCheck.reden } });
        return sendError(res, 'REQUEST_DOES_NOT_MATCH_SCOPES',
          scopeCheck.reden || 'Scope dekt request niet', trace);
      }

      // 3. Bouw versie-B-boxcar-bericht (subject + action + context + evaluations)
      const regPrefix = REGISTER_TO_PREFIX[register];
      let versieBMessage;
      try {
        versieBMessage = buildVersieBQueryMessage({
          claims,
          gqlQuery: req.body.query,
          variables: req.body.variables || {},
          register: regPrefix,
          // ITEM-0166 Fase C — audience is de RESOURCE-URL uit het token
          // (RFC0014 §4.1.3), niet meer een statische register-URL. Voor
          // BR-routes (`_slaWereldBepalingOver`) gaat OPA geen PIP-uitstap
          // doen; voor andere routes is de audience de basis voor het
          // wereld-mechanisme dat `pipMockUrl` bepaalt.
          audience,
          trace,
          // ITEM-0071 → ITEM-0166 Fase C → ITEM-0183 — pipMockUrl volgt uit
          // de wereld die door `bepaalWereldEnTarget` is vastgesteld:
          //   wereld=mock        → MOCK_ADRESBOEK_URL (OPA gebruikt mock-adresboek)
          //   wereld=leverancier → MOCK_ADRESBOEK_URL (test-met-mijn-software:
          //                        de PEP proxyt naar de echte leverancier-LR,
          //                        maar de register-interne PIP-uitstap voor
          //                        LRA0001/LRA0002 (bemiddelingspecificatie-
          //                        validatie) moet in de mock-wereld blijven en
          //                        gaat daarom naar het mock-BR)
          //   wereld=sandbox     → undefined (OPA valt terug op config-adresboek)
          //   wereld=skip        → undefined (BR-routes; OPA doet geen PIP)
          pipMockUrl: (wereld === 'mock' || wereld === 'leverancier')
            ? MOCK_ADRESBOEK_URL
            : undefined,
        });
      } catch (buildErr) {
        logger.error('PEP versie-B bericht-bouw faalde', { error: buildErr.message, register, traceId: trace.traceId });
        emitInspector({ traceId: trace.traceId, spanId: trace.spanId, component: 'pep',
          fase: 'error', type: 'raadpleging', stap: 'versie_b_build_fout',
          data: { register, operatie, error: buildErr.message } });
        return sendError(res, 'INVALID_QUERY_SYNTAX', buildErr.message, trace);
      }

      // Preprocessor-event: AuthZEN-bericht klaar voor verzending naar PDP.
      emitInspector({ traceId: trace.traceId, spanId: trace.spanId,
        component: 'authzen_pre', fase: 'request', type: 'raadpleging',
        stap: 'iwlz_naar_authzen', data: { authzen_request: versieBMessage } });

      // 4. POST naar PDP /access/v1/evaluation
      //    ITEM-0058 Fase C: sourceComponent meesturen zodat PDP en de
      //    geneste OPA-leg de PIP-context kunnen herkennen.
      let pdpResponse;
      try {
        const resp = await fetchClient.post(
          `${PDP_URL}/access/v1/evaluation`,
          versieBMessage,
          {
            headers: {
              'Content-Type': 'application/json',
              ...downstreamTraceHeaders(trace.traceId, sourceComponent),
            },
            timeout: 5000,
            validateStatus: () => true,
          }
        );
        pdpResponse = resp.data;
      } catch (pdpErr) {
        logger.error('PEP → PDP versie-B aanroep mislukt', { error: pdpErr.message, traceId: trace.traceId });
        emitInspector({ traceId: trace.traceId, spanId: trace.spanId, component: 'pep',
          fase: 'error', type: 'raadpleging', stap: 'pdp_niet_bereikbaar',
          data: { register, operatie, error: pdpErr.message } });
        return sendError(res, 'INTERNAL_SERVER_ERROR', 'PDP niet bereikbaar', trace);
      }

      // Preprocessor-event: AuthZEN-response van PDP terug binnen.
      emitInspector({ traceId: trace.traceId, spanId: trace.spanId,
        component: 'authzen_pre', fase: 'response', type: 'raadpleging',
        stap: 'authzen_naar_iwlz', data: { authzen_response: pdpResponse } });

      // 5. PEP-aggregatie: OR-binnen-veld, AND-over-velden (RFC0052 §5.3)
      const aggregaat = aggregateVersieBResponse({
        requestMessage: versieBMessage,
        pdpResponse,
        trace,
      });

      // ── Inspector: PDP-beslissing ontvangen ──
      emitInspector({
        traceId:   trace.traceId,
        spanId:    trace.spanId,
        component: 'pep',
        fase:      'stap',
        type:      'raadpleging',
        stap:      'pdp_beslissing',
        data: {
          register,
          operatie,
          allowed:      aggregaat.httpStatus === 200,
          rol:          claims.rol,
          uzovi:        claims.uzovi,
          agb_code:     claims.agb_code,
          httpStatus:   aggregaat.httpStatus,
          perField:     aggregaat.perField,
          pdp_response: pdpResponse,
          ...(sourceComponent ? { sourceComponent } : {}),
        },
      });

      if (aggregaat.httpStatus !== 200) {
        // X-B3-TraceId-correlatie-header wordt door sendError via trace meegestuurd.
        return sendError(res, 'POLICY_ACCESS_DENIED',
          `Toegang geweigerd: velden ${(aggregaat.auditLog?.denied_fields || []).join(', ')}`,
          trace);
      }

      // 6. Veldniveau-autorisatie (legacy field-auth-matrix, RFC0014 [13]).
      const requestedFields = extractFieldNames(body.query);
      const fieldCheck = checkFieldAuthorization(register, requestedFields, claims.rol);
      if (!fieldCheck.allowed) {
        logger.warn('PEP veldniveau-weigering', {
          register,
          rol:       claims.rol,
          forbidden: fieldCheck.forbidden,
          traceId:   trace.traceId,
        });
        emitInspector({ traceId: trace.traceId, spanId: trace.spanId, component: 'pep',
          fase: 'error', type: 'raadpleging', stap: 'veld_autorisatie',
          data: { register, rol: claims.rol, forbidden: fieldCheck.forbidden,
                  foutcode: '[13]' } });
        return sendError(
          res,
          'POLICY_ACCESS_DENIED',
          `Veld(en) niet toegestaan voor rol ${claims.rol}: ${fieldCheck.forbidden.join(', ')}`,
          trace
        );
      }

      // 7. X-Claims header samenstellen uit JWT-claims (versie-B-equivalent
      //    van het legacy PDP-body-pad).
      const rawToken  = bearerToken.slice(7); // strip 'Bearer '
      const pdpBody = {
        allowed:    true,
        rol:        claims.rol,
        uzovi:      claims.uzovi    || null,
        agb_code:   claims.agb_code || null,
        partij_id:  claims.partij_id|| null,
        name:       claims.name     || null,
        scopes:     claims.scopes   || [],
        consent_id: claims.consent_id || null,
        act:        claims.act      || null,
      };
      const claimsHdr = buildClaimsHeader(pdpBody, rawToken);

      // ── 6. Request doorzetten naar register ──
      //    ITEM-0058 Fase C: sourceComponent meegeven aan proxyRequest zodat
      //    de PIP-leg naar het register als zodanig herkenbaar is in inspector.
      let proxyResult;
      try {
        proxyResult = await proxyRequest({
          targetUrl,
          body:            req.body,
          claimsHeader:    claimsHdr,
          trace,
          sourceComponent,
        });
      } catch (proxyErr) {
        if (proxyErr.pepCode === 'GATEWAY_TIMEOUT') {
          emitInspector({ traceId: trace.traceId, spanId: trace.spanId, component: 'pep',
            fase: 'error', type: 'raadpleging', stap: 'proxy',
            data: { register, targetUrl, foutcode: '[17]' } });
          return sendError(res, 'GATEWAY_TIMEOUT', `Register ${register} reageert niet`, trace);
        }
        emitInspector({ traceId: trace.traceId, spanId: trace.spanId, component: 'pep',
          fase: 'error', type: 'raadpleging', stap: 'proxy',
          data: { register, targetUrl, foutcode: '[16]' } });
        return sendError(res, 'BAD_GATEWAY', `Register ${register} niet bereikbaar`, trace);
      }

      // ── Inspector: response ontvangen van register ──
      emitInspector({
        traceId:   trace.traceId,
        spanId:    trace.spanId,
        component: 'pep',
        fase:      'response',
        type:      'raadpleging',
        stap:      'register_response',
        data: {
          register,
          operatie,
          targetUrl,
          rol:             pdpBody.rol,
          httpStatus:      proxyResult.status,
          allowed:         true,
          response_data:   proxyResult.data,
          response_headers: proxyResult.headers,
          ...(sourceComponent ? { sourceComponent } : {}),
        },
      });

      // ── ITEM-0077 Fase 2 — Fire-and-forget capture-hook ──
      // Wanneer `captureHookUrl` gezet is (alleen op `/br-opvang/graphql`),
      // sturen we een POST met de opgevangen leverancier-request + register-
      // response naar de opvang-ontvanger van het developer-portaal. Fire-and-
      // forget: niet afwachten, niet blokkeren, HTTP-fout wordt gelogd maar
      // resulteert NIET in een 5xx naar de leverancier-caller. PEP kent geen
      // `correlatieVar` — die kennis leeft in de flow-definitie en wordt door
      // de opvang-runner (Fase 4) toegepast op de buffer.
      if (captureHookUrl) {
        const captureEntry = bouwCaptureEntry({
          agb: extractAgbUitSub(jwtPayload?.sub),
          register,
          req,
          proxyResult,
        });
        // Fire-and-forget: we niet-awaiten. verstuurCaptureEntry vangt errors
        // intern af (zie opvang-capture.js) → geen unhandled rejection en
        // geen 5xx naar de leverancier bij onbereikbare ontvanger.
        verstuurCaptureEntry(captureHookUrl, captureEntry, {
          headers: downstreamTraceHeaders(trace.traceId),
          logger,
        });
      }

      // ── 7. Response teruggeven ──
      // Content-Type: application/graphql-response+json (Fase 4 taak van register zelf;
      // PEP geeft het door zoals het register het geeft — of stelt het in als het register
      // het nog niet doet).
      const contentType = proxyResult.headers['content-type'] ||
        'application/graphql-response+json';

      res.status(proxyResult.status)
        .set('Content-Type', contentType)
        .set('X-B3-TraceId', trace.traceId)
        .set('X-B3-SpanId',  trace.spanId)
        .json(proxyResult.data);

    } catch (err) {
      logger.error('PEP interne fout', { error: err.message, stack: err.stack, traceId: trace.traceId });
      emitInspector({ traceId: trace.traceId, spanId: trace.spanId, component: 'pep',
        fase: 'error', type: 'raadpleging', stap: 'interne_fout',
        data: { register, error: err.message } });
      return sendError(res, 'INTERNAL_SERVER_ERROR', err.message, trace);
    }
  };
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// Indicatieregister
app.post('/ir/graphql',
  mtlsCheck,
  registerHandler('indicatieregister')
);

// Bemiddelingsregister
app.post('/br/graphql',
  mtlsCheck,
  registerHandler('bemiddelingsregister')
);

// Leveringsregister
app.post('/lr/graphql',
  mtlsCheck,
  registerHandler('leveringsregister')
);

// ─── Lean-sandbox mock-routes (ITEM-0070 fase A; ITEM-0166 Fase C AC C7) ────
// Deze routes zijn additief naast de bestaande register-routes.
// Onder de nieuwe architectuur (Fase C) zijn de mock-routes en de reguliere
// routes functioneel gelijkwaardig: proxy-target en PIP-adresboek-keuze
// komen allebei uit de audience-claim, niet uit de route-naam. Ze blijven
// bestaan omdat `raadpleger.js:193` (developer-portaal) nog steeds POST'et
// naar `${pepMockBaseUrl}/${register}-mock/graphql`; verwijdering breekt
// die client. Samenvoegen is een aparte opschoon-taak (buiten scope C7).
app.post('/ir-mock/graphql',
  mtlsCheck,
  registerHandler('indicatieregister')
);
app.post('/br-mock/graphql',
  mtlsCheck,
  registerHandler('bemiddelingsregister')
);
app.post('/lr-mock/graphql',
  mtlsCheck,
  registerHandler('leveringsregister')
);

// ─── Opvang-routes (ITEM-0077 Fase 2 = BR thin-slice; ITEM-0078 Fase B = IR/LR) ──
// `/br-opvang/graphql`, `/ir-opvang/graphql` en `/lr-opvang/graphql` zijn
// varianten van hun `-mock`-tegenhangers: dezelfde volledige middleware-keten
// (mTLS, token, scope-check, PDP versie-B, veld-autorisatie, forward naar
// fixture-mock), maar mét een fire-and-forget capture-hook die elke opgevangen
// leverancier-request + register-response naar de opvang-ontvanger van het
// developer-portaal stuurt. De opvang-runner leest daaruit en matcht per stap
// tegen de flow-definitie.
//
// IR/LR (ITEM-0078 Fase B): FLOW-ZA-01 stap 3 raadpleegt IR via QIR-0002-ZA;
// zonder IR-opvang kan die stap niet worden opgevangen. LR-opvang is
// voorbereidend voor toekomstige FLOW-ZA-07/08.
//
// Belangrijk: alleen deze drie routes zetten `captureHookUrl`. Bestaande
// routes (/br/graphql, /br-mock/graphql, /ir/graphql, /ir-mock/graphql,
// /lr/graphql, /lr-mock/graphql, /notificatie) blijven onaangeroerd.
const OPVANG_ONTVANGER_URL = process.env.OPVANG_ONTVANGER_URL ||
  'http://developer-portaal:3010/api/opvang/ontvang-request';
// ITEM-0166 Fase C AC C3b — mockMode-vlag verwijderd. `captureHookUrl`
// blijft onafhankelijk (dat was al zo).
app.post('/br-opvang/graphql',
  mtlsCheck,
  registerHandler('bemiddelingsregister', { captureHookUrl: OPVANG_ONTVANGER_URL })
);
app.post('/ir-opvang/graphql',
  mtlsCheck,
  registerHandler('indicatieregister',    { captureHookUrl: OPVANG_ONTVANGER_URL })
);
app.post('/lr-opvang/graphql',
  mtlsCheck,
  registerHandler('leveringsregister',    { captureHookUrl: OPVANG_ONTVANGER_URL })
);

// ─── POST /notificatie — Notificatie routing via JWT aud-claim ────────────────
/**
 * Ontvangt een GraphQL mutation zendNotificatie van een register (BR/IR) of portaal (CIZ).
 * Conform netwerkpunt.graphql + RFC0008 + RFC0014 §4.1.3:
 *
 *   1. JWT valideren via PDP /decide/notificatie
 *   2. notificatieInput.ontvangerID ophalen uit GraphQL variables
 *   3. targetUrl bepalen via JWT aud-claim (RFC0014 §4.1.3)
 *      — afzender heeft audience=resourceEndpointuri bij token-aanvraag opgegeven
 *   4. GraphQL mutation doorsturen naar targetUrl (notificatie-endpoint van de
 *      ontvanger: leverancierssoftware, zorgaanbieder-portaal of de
 *      sandbox-ontvanger in het developer-portaal)
 *
 * Geen tweede adresboek-aanroep — consistent met registerHandler.
 */

app.post('/notificatie', mtlsCheck, async (req, res) => {
  const trace = req.trace;

  try {
    // ── 1. Authorization header ──
    const bearerToken = extractBearerToken(req);
    if (!bearerToken) {
      return sendError(res, 'UNAUTHORIZED', 'Authorization header ontbreekt', trace);
    }

    // ── 2. GraphQL variables uitpakken ──
    // IR, BR en LR sturen: variables: { ontvangerID, ... } (flat, afsprakenstelsel §3.6.2)
    // Oudere afzenders:      variables: { input: { ontvangerID, ... } }
    // Fallback: top-level body velden (legacy compat)
    const notificatieInput = req.body?.variables?.input   // oudere afzenders (input wrapper)
      || req.body?.variables                               // registers (flat GQL variables)
      || req.body;                                         // top-level fallback
    if (!notificatieInput?.ontvangerID) {
      return sendError(res, 'NO_OPERATION',
        'ontvangerID ontbreekt — verwacht in variables.input, variables, of body', trace);
    }

    const {
      ontvangerID, ontvangerIDType,
      afzenderID,  afzenderIDType,
      eventType,
    } = notificatieInput;

    if (!ontvangerID || !ontvangerIDType) {
      return sendError(res, 'NO_OPERATION',
        'notificatieInput.ontvangerID en ontvangerIDType zijn verplicht', trace);
    }

    // ── Inspector: inkomende notificatie ──
    // KVK → CIZ is afzender (indicatieregister)
    // UZOVI → ZK is afzender (bemiddelingsregister)
    // AGB → ZA is afzender (leveringsregister, Fase 5)
    const notifType = afzenderIDType === 'KVK' ? 'notificatie_ciz'
                    : afzenderIDType === 'AGB' ? 'notificatie_lr'
                    : 'notificatie_br';
    emitInspector({
      traceId:   trace.traceId,
      spanId:    trace.spanId,
      component: 'pep',
      fase:      'request',
      type:      notifType,
      stap:      'ontvangen',
      data: {
        afzenderID,
        afzenderIDType,
        ontvangerID,
        ontvangerIDType,
        eventType,
      },
    });

    // ── 3. PDP via RFC0052 versie-B boxcar voor mutations ──
    const claims = await parseToken(bearerToken);
    if (!claims) {
      emitInspector({ traceId: trace.traceId, spanId: trace.spanId, component: 'pep',
        fase: 'error', type: notifType, stap: 'jwt_invalid',
        data: { afzenderID, ontvangerID, foutcode: '[10]' } });
      return sendError(res, 'UNAUTHORIZED', 'JWT ongeldig of ontbreekt', trace);
    }

    // 3. targetUrl uit aud-claim (RFC0014 §4.1.3)
    // Voor notificaties is de aud-claim het ontvangst-endpoint van het portaal/register.
    // Defense-in-depth: aud mag NIET naar PEP zelf wijzen — anders ontstaat een
    // recursieve PEP→PEP-loop (de ontvanger zou opnieuw door PEP heen moeten).
    // ITEM-0166 Fase C AC C12 — normaliseer localhost → developer-portaal
    // vóór proxy (analoog aan register-routes; leveranciers gebruiken vaak
    // localhost:3010 als notificatie-endpoint).
    const targetUrl = normaliseertAudience(extractAudFromJwt(bearerToken));
    if (!targetUrl) {
      logger.warn('PEP notificatie: geen aud-claim in JWT', {
        ontvangerID, traceId: trace.traceId,
      });
      return sendError(res, 'UNAUTHORIZED', 'JWT bevat geen geldige aud-claim (targetUrl)', trace);
    }
    if (audWijstNaarPep(targetUrl)) {
      logger.error('PEP notificatie: aud-claim wijst naar PEP zelf — loop-preventie', {
        targetUrl, ontvangerID, traceId: trace.traceId,
      });
      return sendError(res, 'UNAUTHORIZED',
        'JWT aud-claim wijst naar PEP zelf — notificatie moet een upstream portaal/register-endpoint als doel hebben', trace);
    }
    logger.debug('PEP notificatie targetUrl via JWT aud', { targetUrl, ontvangerID, traceId: trace.traceId });

    // 4. Bouw versie-B mutation-boxcar (zendNotificatie → NTFBR/IR/LR-rule(s) per Netwerkpunt.graphql).
    let versieBMessage;
    try {
      versieBMessage = buildVersieBMutationMessage({
        claims,
        gqlQuery: req.body?.query,
        variables: req.body?.variables || {},
        audience: targetUrl,
        trace,
      });
    } catch (buildErr) {
      logger.error('PEP notificatie versie-B bericht-bouw faalde', {
        error: buildErr.message, traceId: trace.traceId,
      });
      return sendError(res, 'INVALID_QUERY_SYNTAX', buildErr.message, trace);
    }

    // Preprocessor-event: AuthZEN-bericht klaar voor verzending naar PDP.
    emitInspector({ traceId: trace.traceId, spanId: trace.spanId,
      component: 'authzen_pre', fase: 'request', type: 'notificatie',
      stap: 'iwlz_naar_authzen_notificatie', data: { authzen_request: versieBMessage } });

    // 5. POST naar PDP /access/v1/evaluation
    let pdpResponse;
    try {
      const resp = await fetchClient.post(
        `${PDP_URL}/access/v1/evaluation`,
        versieBMessage,
        {
          headers: {
            'Content-Type': 'application/json',
            ...downstreamTraceHeaders(trace.traceId),
          },
          timeout: 5000,
          validateStatus: () => true,
        }
      );
      pdpResponse = resp.data;
    } catch (pdpErr) {
      logger.error('PEP notificatie → PDP versie-B aanroep mislukt', { error: pdpErr.message, traceId: trace.traceId });
      return sendError(res, 'INTERNAL_SERVER_ERROR', 'PDP niet bereikbaar', trace);
    }

    // Preprocessor-event: AuthZEN-response van PDP terug binnen.
    emitInspector({ traceId: trace.traceId, spanId: trace.spanId,
      component: 'authzen_pre', fase: 'response', type: 'notificatie',
      stap: 'authzen_naar_iwlz_notificatie', data: { authzen_response: pdpResponse } });

    // 6. PEP-aggregatie (deny by default bij lege evaluations-array — zendMelding-pad).
    const aggregaat = aggregateVersieBResponse({
      requestMessage: versieBMessage,
      pdpResponse,
      trace,
    });

    // ── Inspector: PDP notificatie-beslissing ──
    emitInspector({
      traceId:   trace.traceId,
      spanId:    trace.spanId,
      component: 'pep',
      fase:      'stap',
      type:      notifType,
      stap:      'pdp_beslissing',
      data: {
        allowed:      aggregaat.httpStatus === 200,
        afzenderID,
        afzenderIDType,
        ontvangerID,
        eventType,
        httpStatus:   aggregaat.httpStatus,
        perField:     aggregaat.perField,
        pdp_response: pdpResponse,
      },
    });

    if (aggregaat.httpStatus !== 200) {
      return sendError(res, 'POLICY_ACCESS_DENIED',
        `Notificatie geweigerd: velden ${(aggregaat.auditLog?.denied_fields || []).join(', ')}`,
        trace);
    }

    // 7. GraphQL mutation doorsturen naar portaal.
    const rawToken  = bearerToken.slice(7);
    const pdpBody = {
      allowed:        true,
      rol:            claims.rol,
      uzovi:          claims.uzovi    || null,
      agb_code:       claims.agb_code || null,
      instantie_type: claims.instantie_type || null,
    };
    const claimsHdr = buildClaimsHeader(pdpBody, rawToken);

    let proxyResult;
    try {
      proxyResult = await proxyRequest({
        targetUrl,
        body:         req.body,         // originele GraphQL mutation body ongewijzigd
        claimsHeader: claimsHdr,
        trace,
      });
    } catch (proxyErr) {
      if (proxyErr.pepCode === 'GATEWAY_TIMEOUT') {
        return sendError(res, 'GATEWAY_TIMEOUT', `Ontvanger ${ontvangerID} reageert niet`, trace);
      }
      return sendError(res, 'BAD_GATEWAY', `Ontvanger ${ontvangerID} niet bereikbaar`, trace);
    }

    // ── Inspector: notificatie afgeleverd ──
    emitInspector({
      traceId:   trace.traceId,
      spanId:    trace.spanId,
      component: 'pep',
      fase:      'response',
      type:      notifType,
      stap:      'afgeleverd',
      data: {
        ontvangerID,
        ontvangerIDType,
        eventType,
        targetUrl,
        httpStatus: proxyResult.status,
      },
    });

    res.status(proxyResult.status)
      .set('X-B3-TraceId', trace.traceId)
      .set('X-B3-SpanId',  trace.spanId)
      .json(proxyResult.data);

  } catch (err) {
    logger.error('PEP notificatie interne fout', { error: err.message });
    return sendError(res, 'INTERNAL_SERVER_ERROR', err.message, trace);
  }
});

// ─── GET /health ──────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    status:   'ok',
    service:  'pep',
    version:  '1.0.0',
    fase:     '6 — PEP (veldniveau-autorisatie actief, register-routing via URL-pad)',
    tijdstip: new Date().toISOString(),
    pdp:      PDP_URL,
    routing:  'register-routes via URL-pad → env-vars; notificatie via JWT aud-claim (RFC0014 §4.1.3)',
  });
});

// ─── 404 catch-all ────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Niet gevonden', path: req.path });
});

// ─── Start ────────────────────────────────────────────────────────────────────
// ITEM-0166 Fase C — de listener draait uitsluitend wanneer het bestand
// direct wordt uitgevoerd (`node src/index.js`). Bij `require('./index.js')`
// vanuit unit-tests wordt de listener niet gestart, zodat pure helpers
// (normaliseertAudience, bepaalWereldEnTarget, ...) getest kunnen worden
// zonder poortconflict.
if (require.main === module) {
  app.listen(PORT, '0.0.0.0', (err) => {
    if (err) throw err; // Express 5: listen-fout (bv. poort bezet) komt hier i.p.v. als exceptie
    logger.info('PEP gestart', {
      port:       PORT,
      ir:         `http://0.0.0.0:${PORT}/ir/graphql`,
      br:         `http://0.0.0.0:${PORT}/br/graphql`,
      lr:         `http://0.0.0.0:${PORT}/lr/graphql`,
      ir_mock:    `http://0.0.0.0:${PORT}/ir-mock/graphql`,
      br_mock:    `http://0.0.0.0:${PORT}/br-mock/graphql`,
      lr_mock:    `http://0.0.0.0:${PORT}/lr-mock/graphql`,
      br_opvang:  `http://0.0.0.0:${PORT}/br-opvang/graphql`,
      ir_opvang:  `http://0.0.0.0:${PORT}/ir-opvang/graphql`,
      lr_opvang:  `http://0.0.0.0:${PORT}/lr-opvang/graphql`,
      notificatie:`http://0.0.0.0:${PORT}/notificatie`,
      health:     `http://0.0.0.0:${PORT}/health`,
      pdp:        PDP_URL,
      mtls:       REQUIRE_MTLS ? 'verplicht' : 'optioneel (dev)',
      omgeving:   process.env.NODE_ENV || 'development',
    });
  });
}

// ITEM-0166 Fase C — exports voor unit-tests. In productie luistert het
// proces op PORT; tests importeren de pure helpers zonder de listener aan
// te raken. `app` is expliciet niet geëxporteerd om per-ongeluk-boot in
// tests te voorkomen.
module.exports = {
  normaliseertAudience,
  bepaalWereldEnTarget,
  _resourceSet,
  _resetAdresboekCache,
  _adresboekCache,          // ITEM-0220: testbaar TTL-verloop via directe Map-toegang
  _slaWereldBepalingOver,
  _wereldViaConstante,
};
