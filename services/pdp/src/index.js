'use strict';
/**
 * pdp/src/index.js — iWlz Policy Decision Point
 *
 * Conform RFC0014 (AuthZEN endpoints, scope-validatie, foutcodes).
 *
 * Endpoints:
 *   POST /decide               — autorisatiebeslissing voor register-queries
 *   POST /decide/notificatie   — validatie + autorisatie voor notificaties
 *   GET  /health               — Docker healthcheck
 *
 * Request /decide:
 *   {
 *     "jwt":       "<Bearer token of token string>",
 *     "register":  "indicatieregister" | "bemiddelingsregister",
 *     "operatie":  "wlzIndicatie" | "bemiddeling" | ...,
 *     "context":   { "wlz_indicatie_id": "...", ... }   // optioneel
 *   }
 *
 * Response 200 (allowed):
 *   {
 *     "allowed":    true,
 *     "rol":        "ZORGKANTOOR",
 *     "uzovi":      "5509",
 *     "agb_code":   null,
 *     "partij_id":  "ZK-5509",
 *     "scopes":     [...],
 *     "trace_id":   "...",
 *     "span_id":    "..."
 *   }
 *
 * Response 4xx/5xx (denied) — RFC0014 §6:
 *   {
 *     "allowed":      false,
 *     "error_code":   "[13]",
 *     "error_message":"Policy: Access Denied",
 *     "http_status":  403,
 *     "reden":        "IRA0001/...",
 *     "trace_id":     "..."
 *   }
 */

const express = require('express');
const logger  = require('./logger');
// jwt.js niet meer nodig in PDP: JWT-parsing en scope-validatie gebeuren in de Preprocessor (PEP).
// De legacy `/decide`-route (regel 83) wordt nog ondersteund voor backward-compat met
// niet-versie-B-callers; intern wordt het AuthZEN-object naar versie-B opgewerkt en
// via evaluateVersieB() naar OPA gestuurd.
const { evaluateVersieB }  = require('./opa');
const { parseToken, validateScopes } = require('./jwt');
const { validateNotificatie, validateMelding } = require('./notificaties');
const { PdpError }                     = require('./errors');
const { tracingMiddleware } = require('./tracing');
const { emitInspector }                = require('./inspector');
const { extractSourceComponent }       = require('./source-component');

const app  = express();
const PORT = parseInt(process.env.PORT || '4003');

app.use(express.json());
// Express 5 laat req.body undefined zonder (JSON-)body; {} houdt het Express 4-gedrag vast.
app.use((req, _res, next) => { req.body ??= {}; next(); });
app.use(tracingMiddleware);

// ─── Hulpfunctie: fout-response ───────────────────────────────────────────────

function errorResponse(res, req, { code, message, http_status, detail, reden }) {
  const trace = req.trace || {};
  logger.warn('PDP beslissing: geweigerd', {
    code, message, detail, reden,
    traceId: trace.traceId,
  });
  return res.status(http_status).json({
    allowed:       false,
    error_code:    code,
    error_message: message,
    http_status,
    detail:        detail || undefined,
    reden:         reden  || undefined,
    trace_id:      trace.traceId,
    span_id:       trace.spanId,
  });
}

// ─── POST /decide ─────────────────────────────────────────────────────────────
/**
 * Autorisatiebeslissing voor register-queries.
 * Verwerkt het JWT, controleert scopes, en roept OPA aan.
 */
app.post('/decide', async (req, res) => {
  const trace = req.trace;
  // ITEM-0058 Fase D — herkomst-tag uit X-Source-Component (legacy /decide-route).
  const sourceComponent = extractSourceComponent(req);

  try {
    const { jwt: rawJwt, register, context = {} } = req.body;
    // Normaliseer operatie: GQL operationNames zijn PascalCase ("WlzIndicatie",
    // "Bemiddelingspecificatie"). OPA-policies verwachten camelCase — alleen de
    // eerste letter lowercase. NIET toLowerCase() want dat breekt camelCase namen
    // zoals "wlzIndicatie" (wordt dan "wlzindicatie" ≠ OPA verwachting).
    const rawOperatie = req.body.operatie || '';
    const operatie = rawOperatie.length > 0
      ? rawOperatie.charAt(0).toLowerCase() + rawOperatie.slice(1)
      : '';

    // ── Inspector: PDP ontvangt verzoek van PEP ──
    emitInspector({
      traceId:   trace.traceId,
      spanId:    trace.spanId,
      component: 'pdp',
      fase:      'request',
      type:      'raadpleging',
      stap:      'ontvangen',
      data: {
        register,
        operatie,
        headers:      req.headers,
        request_body: { jwt: rawJwt || null, register, operatie: rawOperatie, context },
        ...(sourceComponent ? { sourceComponent } : {}),
      },
    });

    // ── 1. Basis-validatie request ──
    if (!rawJwt) {
      emitInspector({
        traceId: trace.traceId, spanId: trace.spanId, component: 'pdp',
        fase: 'response', type: 'raadpleging', stap: 'beslissing',
        data: { allowed: false, code: '[10]', reden: 'JWT ontbreekt', register, operatie },
      });
      return errorResponse(res, req, {
        code: '[10]', message: 'Unauthorized',
        http_status: 401, detail: 'JWT ontbreekt',
      });
    }
    if (!register) {
      emitInspector({
        traceId: trace.traceId, spanId: trace.spanId, component: 'pdp',
        fase: 'response', type: 'raadpleging', stap: 'beslissing',
        data: { allowed: false, code: '[08]', reden: 'register ontbreekt', register, operatie },
      });
      return errorResponse(res, req, {
        code: '[08]', message: 'No Operation',
        http_status: 400, detail: 'register ontbreekt',
      });
    }
    if (!operatie) {
      emitInspector({
        traceId: trace.traceId, spanId: trace.spanId, component: 'pdp',
        fase: 'response', type: 'raadpleging', stap: 'beslissing',
        data: { allowed: false, code: '[08]', reden: 'operatie ontbreekt', register, operatie },
      });
      return errorResponse(res, req, {
        code: '[08]', message: 'No Operation',
        http_status: 400, detail: 'operatie ontbreekt',
      });
    }

    // ── 2. JWT parsen ──
    const authHeader = rawJwt.startsWith('Bearer ')
      ? rawJwt
      : `Bearer ${rawJwt}`;

    const claims = await parseToken(authHeader);

    if (!claims) {
      emitInspector({
        traceId: trace.traceId, spanId: trace.spanId, component: 'pdp',
        fase: 'response', type: 'raadpleging', stap: 'beslissing',
        data: { allowed: false, code: '[10]', reden: 'Token ongeldig of verlopen', register, operatie },
      });
      return errorResponse(res, req, {
        code: '[10]', message: 'Unauthorized',
        http_status: 401, detail: 'Token ongeldig of verlopen',
      });
    }

    if (!claims.rol) {
      emitInspector({
        traceId: trace.traceId, spanId: trace.spanId, component: 'pdp',
        fase: 'response', type: 'raadpleging', stap: 'beslissing',
        data: { allowed: false, code: '[12]', reden: 'Rol niet bepaalbaar', register, operatie },
      });
      return errorResponse(res, req, {
        code: '[12]', message: 'Not Allowed',
        http_status: 403, detail: 'Rol niet bepaalbaar uit token',
      });
    }

    // ── 3. Scope-validatie (RFC0014 §6 [14]) ──
    // ── Inspector: JWT succesvol geparsed en rol bepaald ──
    emitInspector({
      traceId:   trace.traceId,
      spanId:    trace.spanId,
      component: 'pdp',
      fase:      'stap',
      type:      'raadpleging',
      stap:      'jwt_parsed',
      data:      { register, operatie, jwt_payload: claims },
    });

    const scopeCheck = validateScopes(claims.scopes, register, operatie);
    if (!scopeCheck.ok && claims.nid_token) {
      emitInspector({
        traceId: trace.traceId, spanId: trace.spanId, component: 'pdp',
        fase: 'response', type: 'raadpleging', stap: 'beslissing',
        data: { allowed: false, code: '[14]', reden: scopeCheck.reden, register, operatie, rol: claims.rol },
      });
      return errorResponse(res, req, {
        code: '[14]', message: 'Request Does Not Match Scopes',
        http_status: 403, detail: scopeCheck.reden,
      });
    }

    // ── 4. OPA autorisatie ──
    // /decide is deprecated — gebruik /access/v1/evaluation (AuthZEN versie-B).
    // Backward-compat: bouw versie-B-bericht met één evaluation uit het legacy-pad.
    const legacyAuthzen = {
      subject: { type: 'token_bearer', id: claims.sub || 'onbekend', properties: {
        rol: claims.rol, uzovi: claims.uzovi || null, agb_code: claims.agb_code || null,
        scopes: claims.scopes || [], token: 'aanwezig',
      }},
      evaluations: [{
        resource: {
          type: 'graphql_field',
          id: context?.wlzIndicatieID || context?.wlzIndicatieId || context?.bemiddelingspecificatieID || context?.bemiddelingspecificatieId || context?.overdrachtID || context?.id || '*',
          properties: { policy_id: '', ...(context || {}) },
        },
        action: { name: operatie, properties: { register } },
      }],
      context: { time: new Date().toISOString() },
    };
    const opaRaw = await evaluateVersieB({ authzen: legacyAuthzen, trace, sourceComponent });
    const first = opaRaw.evaluations?.[0];
    const opaResult = opaRaw.opa_error
      ? { allowed: false, reason: 'Autorisatieservice (OPA) niet bereikbaar', opa_error: opaRaw.opa_error }
      : !first
        ? { allowed: false, reason: 'OPA gaf geen evaluation terug' }
        : first.decision === true
          ? { allowed: true }
          : { allowed: false, reason: first.context?.reason_admin?.message || first.context?.reason_admin?.code || 'Niet geautoriseerd' };

    // ── Inspector: OPA evaluatie — volledig input + resultaat ──
    emitInspector({
      traceId:   trace.traceId,
      spanId:    trace.spanId,
      component: 'pdp',
      fase:      'stap',
      type:      'raadpleging',
      stap:      'opa_eval',
      data: {
        register,
        operatie,
        opa_input:  legacyAuthzen,
        opa_result: opaResult,
      },
    });

    if (!opaResult.allowed) {
      emitInspector({
        traceId: trace.traceId, spanId: trace.spanId, component: 'pdp',
        fase: 'response', type: 'raadpleging', stap: 'beslissing',
        data: {
          allowed: false, code: '[13]',
          reden: opaResult.reason,
          register, operatie, rol: claims.rol,
        },
      });
      return errorResponse(res, req, {
        code: '[13]', message: 'Policy: Access Denied',
        http_status: 403,
        reden: opaResult.reason,
        detail: opaResult.opa_error || undefined,
      });
    }

    // ── 5. Toegestaan ──
    logger.info('PDP beslissing: toegestaan', {
      register, operatie,
      rol: claims.rol, actor: claims.sub,
      traceId: trace.traceId,
    });

    const responseBody = {
      allowed:    true,
      rol:        claims.rol,
      uzovi:      claims.uzovi     || null,
      agb_code:   claims.agb_code  || null,
      partij_id:  claims.partij_id || null,
      name:       claims.name      || null,
      scopes:     claims.scopes    || [],
      consent_id: claims.consent_id|| null,
      act:        claims.act       || null,
      trace_id:   trace.traceId,
      span_id:    trace.spanId,
    };

    emitInspector({
      traceId:   trace.traceId,
      spanId:    trace.spanId,
      component: 'pdp',
      fase:      'response',
      type:      'raadpleging',
      stap:      'beslissing',
      data: {
        allowed:       true,
        rol:           claims.rol,
        register,
        operatie,
        uzovi:         claims.uzovi    || null,
        agb_code:      claims.agb_code || null,
        response_body: responseBody,
      },
    });

    return res.status(200).json(responseBody);

  } catch (err) {
    logger.error('PDP interne fout', {
      error: err.message, stack: err.stack,
      traceId: trace.traceId,
    });
    emitInspector({
      traceId: trace.traceId, spanId: trace.spanId, component: 'pdp',
      fase: 'error', type: 'raadpleging', stap: 'interne_fout',
      data: { error: err.message },
    });
    return errorResponse(res, req, {
      code: '[15]', message: 'Internal Server Error',
      http_status: 500, detail: err.message,
    });
  }
});

// ─── POST /decide/notificatie ─────────────────────────────────────────────────
/**
 * Validatie + autorisatie voor notificaties (RFC0008).
 * Controleert instantie_type, afzenderIDType, eventType en ontvangerIDType.
 */
app.post('/decide/notificatie', async (req, res) => {
  const trace = req.trace;

  try {
    const {
      jwt: rawJwt,
      afzenderID, afzenderIDType,
      eventType,
      ontvangerID, ontvangerIDType,
    } = req.body;

    const notifType = afzenderIDType === 'KVK' ? 'notificatie_ciz' : 'notificatie_br';

    // ── Inspector: PDP ontvangt notificatie-verzoek ──
    emitInspector({
      traceId:   trace.traceId,
      spanId:    trace.spanId,
      component: 'pdp',
      fase:      'request',
      type:      notifType,
      stap:      'ontvangen',
      data:      { afzenderID, afzenderIDType, ontvangerID, ontvangerIDType, eventType },
    });

    // ── 1. JWT parsen ──
    if (!rawJwt) {
      emitInspector({
        traceId: trace.traceId, spanId: trace.spanId, component: 'pdp',
        fase: 'response', type: notifType, stap: 'beslissing',
        data: { allowed: false, code: '[10]', reden: 'JWT ontbreekt' },
      });
      return errorResponse(res, req, {
        code: '[10]', message: 'Unauthorized',
        http_status: 401, detail: 'JWT ontbreekt',
      });
    }

    const authHeader = rawJwt.startsWith('Bearer ') ? rawJwt : `Bearer ${rawJwt}`;
    const claims     = await parseToken(authHeader);

    if (!claims) {
      emitInspector({
        traceId: trace.traceId, spanId: trace.spanId, component: 'pdp',
        fase: 'response', type: notifType, stap: 'beslissing',
        data: { allowed: false, code: '[10]', reden: 'Token ongeldig' },
      });
      return errorResponse(res, req, {
        code: '[10]', message: 'Unauthorized',
        http_status: 401, detail: 'Token ongeldig',
      });
    }

    // ── 2. Notificatie-specifieke validatie ──
    const notifCheck = validateNotificatie(claims, {
      afzenderID, afzenderIDType, eventType, ontvangerID, ontvangerIDType,
    });

    if (!notifCheck.ok) {
      logger.warn('PDP notificatie: validatie mislukt', {
        code: notifCheck.code, message: notifCheck.message,
        eventType, afzenderIDType, ontvangerIDType,
        traceId: trace.traceId,
      });
      emitInspector({
        traceId: trace.traceId, spanId: trace.spanId, component: 'pdp',
        fase: 'response', type: notifType, stap: 'beslissing',
        data: {
          allowed: false, code: notifCheck.code,
          reden: notifCheck.message,
          eventType, afzenderIDType, ontvangerIDType,
        },
      });
      return res.status(notifCheck.http_status).json({
        allowed:       false,
        error_code:    notifCheck.code,
        error_message: notifCheck.message,
        http_status:   notifCheck.http_status,
        trace_id:      trace.traceId,
        span_id:       trace.spanId,
      });
    }

    // ── 3. Scope-check voor notificatie-scope ──
    const notifScope = ontvangerIDType === 'AGB'
      ? 'organisaties/zorgaanbieder/notificaties/notificatie:create'
      : 'organisaties/zorgkantoor/notificaties/notificatie:create';

    if (claims.nid_token) {
      if (!claims.scopes.includes(notifScope)) {
        if (claims.rol !== 'CIZ') {
          emitInspector({
            traceId: trace.traceId, spanId: trace.spanId, component: 'pdp',
            fase: 'response', type: notifType, stap: 'beslissing',
            data: { allowed: false, code: '[14]', reden: `Scope '${notifScope}' vereist` },
          });
          return errorResponse(res, req, {
            code: '[14]', message: 'Request Does Not Match Scopes',
            http_status: 403,
            detail: `Scope '${notifScope}' vereist voor notificaties`,
          });
        }
      }
    }

    // ── 4. Toegestaan ──
    // Token-verificatie (IRA0001) vindt plaats bij token-uitgifte, niet hier.
    logger.info('PDP notificatie: toegestaan', {
      eventType, afzenderIDType, ontvangerIDType,
      rol: claims.rol, traceId: trace.traceId,
    });

    emitInspector({
      traceId:   trace.traceId,
      spanId:    trace.spanId,
      component: 'pdp',
      fase:      'response',
      type:      notifType,
      stap:      'beslissing',
      data: {
        allowed:        true,
        rol:            claims.rol,
        eventType,
        afzenderIDType,
        ontvangerIDType,
      },
    });

    return res.status(200).json({
      allowed:       true,
      rol:           claims.rol,
      uzovi:         claims.uzovi    || null,
      agb_code:      claims.agb_code || null,
      instantie_type:claims.instantie_type || null,
      trace_id:      trace.traceId,
      span_id:       trace.spanId,
    });

  } catch (err) {
    logger.error('PDP notificatie interne fout', {
      error: err.message, traceId: trace.traceId,
    });
    emitInspector({
      traceId: trace.traceId, spanId: trace.spanId, component: 'pdp',
      fase: 'error', type: 'notificatie', stap: 'interne_fout',
      data: { error: err.message },
    });
    return errorResponse(res, req, {
      code: '[15]', message: 'Internal Server Error',
      http_status: 500, detail: err.message,
    });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// POST /access/v1/evaluation — AuthZEN NL Gov conform endpoint
//
// Na de AuthZEN-refactor:
//   - JWT is al geparsed door de Preprocessor (PEP-zijde)
//   - Claims zitten in subject.properties (rol, uzovi, agb_code, scopes, token)
//   - Scope-validatie is al gedaan in de Preprocessor
//   - PDP geeft het AuthZEN-object direct door aan OPA
//   - Notificaties: validatie op basis van claims in subject.properties
//   - Geen iWlz-specifieke velden meer — puur AuthZEN in en out
// ═══════════════════════════════════════════════════════════════════════════════

app.post('/access/v1/evaluation', async (req, res) => {
  const trace = req.trace;
  const { subject, resource, action, context: authzContext } = req.body || {};
  // ITEM-0058 Fase D — herkomst-tag uit X-Source-Component. Wordt doorgegeven aan
  // evaluateVersieB() voor de OPA-request-headers en opgenomen in inspector-events.
  const sourceComponent = extractSourceComponent(req);

  emitInspector({
    traceId: trace.traceId, spanId: trace.spanId,
    component: 'authzen', fase: 'request', type: 'authzen_evaluation', stap: 'ontvangen',
    data: {
      authzen_request: { subject, resource, action, context: authzContext, evaluations: req.body?.evaluations },
      headers: { 'content-type': req.headers['content-type'], 'x-b3-traceid': req.headers['x-b3-traceid'] },
      ...(sourceComponent ? { sourceComponent } : {}),
    },
  });

  // Basisvalidatie AuthZEN structuur (RFC0052 versie-B en pre-versie-B).
  if (!subject?.type || !subject?.id || !action?.name) {
    const err = { decision: false, context: { reason: 'AuthZEN: subject (type+id) en action (name) zijn verplicht' } };
    emitInspector({ traceId: trace.traceId, spanId: trace.spanId,
      component: 'authzen', fase: 'response', type: 'authzen_evaluation', stap: 'validatie_fout',
      data: { authzen_response: err },
    });
    return res.status(400).json(err);
  }

  // ── RFC0052 versie-B detectie ─────────────────────────────────────────
  // Een versie-B-boxcar bevat een evaluations-array van lengte > 0 en gebruikt
  // action.name "graphql:query" / "graphql:mutation". In dat pad delegeren we
  // de hele evaluatie aan OPA en bouwen we de iWlz-vertaling niet hier op.
  const evaluationsArr = Array.isArray(req.body?.evaluations) ? req.body.evaluations : null;
  if (evaluationsArr && evaluationsArr.length > 0) {
    try {
      const opaRaw = await evaluateVersieB({ authzen: req.body, trace, sourceComponent });
      const responseBody = { evaluations: opaRaw.evaluations };
      emitInspector({ traceId: trace.traceId, spanId: trace.spanId,
        component: 'authzen', fase: 'response', type: 'authzen_evaluation', stap: 'beslissing_versie_b',
        data: { authzen_response: responseBody, opa_error: opaRaw.opa_error || null, sourceComponent },
      });
      return res.status(opaRaw.opa_error ? 502 : 200).json(responseBody);
    } catch (err) {
      logger.error('Versie-B evaluatie fout', { error: err.message, traceId: trace.traceId });
      return res.status(500).json({ evaluations: [], opa_error: err.message });
    }
  }

  // Pre-versie-B: claims uit subject.properties (gezet door Preprocessor).
  const props   = subject.properties || {};
  const rol     = props.rol      || null;
  const uzovi   = props.uzovi    || null;
  const agbCode = props.agb_code || null;

  if (!rol) {
    const err = { decision: false, context: { error_code: '[12]', reason: 'Rol ontbreekt in subject.properties — JWT-parsing mislukt in Preprocessor?' } };
    emitInspector({ traceId: trace.traceId, spanId: trace.spanId,
      component: 'authzen', fase: 'response', type: 'authzen_evaluation', stap: 'validatie_fout',
      data: { authzen_response: err },
    });
    return res.status(403).json(err);
  }

  const isNotificatie = action.name === 'zendNotificatie';
  const isMelding     = action.name === 'zendMelding';

  try {
    if (isNotificatie) {
      // ── NOTIFICATIE FLOW ──────────────────────────────────────────────
      // Claims zijn al in subject.properties — geen JWT-parsing nodig
      const afzenderIDType = subject.type;
      const ontvangerIDType = resource?.type;
      const eventType = action.properties?.eventType;

      // Notificatie-specifieke validatie (IDType, eventType checks)
      const notifCheck = validateNotificatie(
        { rol, uzovi, agb_code: agbCode, instantie_type: props.instantie_type, kvk: props.kvk || null, scopes: props.scopes || [] },
        { afzenderID: subject.id, afzenderIDType, eventType, ontvangerID: resource?.id, ontvangerIDType }
      );
      if (!notifCheck.ok) {
        const authzenResp = { decision: false, context: { error_code: notifCheck.code, reason: notifCheck.message } };
        emitInspector({ traceId: trace.traceId, spanId: trace.spanId,
          component: 'authzen', fase: 'response', type: 'authzen_evaluation', stap: 'beslissing',
          data: { authzen_response: authzenResp },
        });
        return res.status(notifCheck.http_status).json(authzenResp);
      }

      const authzenResp = {
        decision: true,
        context: { rol, uzovi, agb_code: agbCode, instantie_type: props.instantie_type || null },
      };
      emitInspector({
        traceId: trace.traceId, spanId: trace.spanId,
        component: 'authzen', fase: 'response', type: 'authzen_evaluation', stap: 'beslissing',
        data: { authzen_response: authzenResp },
      });
      return res.status(200).json(authzenResp);

    } else if (isMelding) {
      // ── MELDING FLOW ─────────────────────────────────────────────────
      const afzenderIDType = subject.type;
      const ontvangerIDType = resource?.type;
      const meldingType = action.properties?.meldingType || action.properties?.eventType;

      const meldingCheck = validateMelding(
        { rol, uzovi, agb_code: agbCode, instantie_type: props.instantie_type, kvk: props.kvk || null, scopes: props.scopes || [] },
        { afzenderID: subject.id, afzenderIDType, meldingType, ontvangerID: resource?.id, ontvangerIDType }
      );
      if (!meldingCheck.ok) {
        const authzenResp = { decision: false, context: { error_code: meldingCheck.code || '[14]', reason: meldingCheck.message } };
        emitInspector({ traceId: trace.traceId, spanId: trace.spanId,
          component: 'authzen', fase: 'response', type: 'authzen_evaluation', stap: 'beslissing',
          data: { authzen_response: authzenResp },
        });
        return res.status(meldingCheck.http_status || 400).json(authzenResp);
      }

      const authzenResp = {
        decision: true,
        context: { rol, uzovi, agb_code: agbCode, instantie_type: props.instantie_type || null },
      };
      emitInspector({ traceId: trace.traceId, spanId: trace.spanId,
        component: 'authzen', fase: 'response', type: 'authzen_evaluation', stap: 'beslissing',
        data: { authzen_response: authzenResp },
      });
      return res.status(200).json(authzenResp);

    } else {
      // ── RAADPLEGING FLOW ─────────────────────────────────────────────
      // Geef AuthZEN direct door aan OPA — geen iWlz-vertaling meer
      const register = action.properties?.register || resource?.type || '';
      const operatie = (() => { const n = action.name || ''; return n.charAt(0).toLowerCase() + n.slice(1); })();

      if (!register || !operatie) {
        const err = { decision: false, context: { error_code: '[08]', reason: 'register (action.properties.register) en operatie (action.name) zijn verplicht' } };
        return res.status(400).json(err);
      }

      emitInspector({
        traceId: trace.traceId, spanId: trace.spanId,
        component: 'authzen', fase: 'stap', type: 'authzen_evaluation', stap: 'opa_evaluatie',
        data: { register, operatie },
      });

      // AuthZEN direct naar OPA (operatie genormaliseerd in action.name).
      // Het versie-B-pad accepteert óf een evaluations-array (boxcar) óf — in
      // backward-compat-modus — een resource/action-paar dat we hier opwerken.
      const incomingHasEvaluations = Array.isArray(req.body?.evaluations) && req.body.evaluations.length > 0;
      const authzenForOpa = incomingHasEvaluations
        ? { ...req.body, action: { ...action, name: operatie } }
        : {
            subject: req.body.subject || {},
            evaluations: [{
              resource: {
                ...(req.body.resource || {}),
                properties: { policy_id: '', ...((req.body.resource && req.body.resource.properties) || {}) },
              },
              action: { ...action, name: operatie },
            }],
            context: req.body.context || {},
          };

      const opaRaw = await evaluateVersieB({ authzen: authzenForOpa, trace, sourceComponent });
      const firstEval = opaRaw.evaluations?.[0];
      const opaResult = opaRaw.opa_error
        ? { allowed: false, reason: 'Autorisatieservice (OPA) niet bereikbaar', opa_error: opaRaw.opa_error }
        : !firstEval
          ? { allowed: false, reason: 'OPA gaf geen evaluation terug' }
          : firstEval.decision === true
            ? { allowed: true }
            : { allowed: false, reason: firstEval.context?.reason_admin?.message || firstEval.context?.reason_admin?.code || 'Niet geautoriseerd' };

      if (!opaResult.allowed) {
        const authzenResp = {
          decision: false,
          context: { error_code: '[13]', reason: opaResult.reason || 'Niet geautoriseerd', opa_error: opaResult.opa_error || undefined },
        };
        emitInspector({ traceId: trace.traceId, spanId: trace.spanId,
          component: 'authzen', fase: 'response', type: 'authzen_evaluation', stap: 'beslissing',
          data: { authzen_response: authzenResp },
        });
        return res.status(403).json(authzenResp);
      }

      const authzenResp = {
        decision: true,
        context: {
          rol, uzovi, agb_code: agbCode,
          partij_id: props.partij_id || null,
          scopes:    props.scopes    || [],
          name:      props.name      || null,
        },
      };
      emitInspector({
        traceId: trace.traceId, spanId: trace.spanId,
        component: 'authzen', fase: 'response', type: 'authzen_evaluation', stap: 'beslissing',
        data: { authzen_response: authzenResp },
      });
      return res.status(200).json(authzenResp);
    }

  } catch (err) {
    logger.error('AuthZEN evaluation fout', { error: err.message, traceId: trace.traceId });
    const authzenResp = { decision: false, context: { error_code: '[15]', reason: err.message } };
    emitInspector({ traceId: trace.traceId, spanId: trace.spanId,
      component: 'authzen', fase: 'error', type: 'authzen_evaluation', stap: 'interne_fout',
      data: { authzen_response: authzenResp, error: err.message },
    });
    return res.status(500).json(authzenResp);
  }
});


// ─── GET /health ──────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    status:  'ok',
    service: 'pdp',
    version: '2.0.0',
    fase:    '2 — PDP + PRP + AuthZEN NL Gov',
    authzen: '/access/v1/evaluation',
    tijdstip: new Date().toISOString(),
  });
});

// ─── Catch-all voor onbekende routes ──────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Niet gevonden', path: req.path });
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', (err) => {
  if (err) throw err; // Express 5: listen-fout (bv. poort bezet) komt hier i.p.v. als exceptie
  logger.info('PDP gestart', {
    port: PORT,
    decide:         `http://0.0.0.0:${PORT}/decide`,
    decideNotif:    `http://0.0.0.0:${PORT}/decide/notificatie`,
    authzen:        `http://0.0.0.0:${PORT}/access/v1/evaluation`,
    health:         `http://0.0.0.0:${PORT}/health`,
    opa:            process.env.OPA_URL || 'http://opa:8181',
    omgeving:       process.env.NODE_ENV || 'development',
  });
});
