'use strict';
/**
 * opa.js — OPA Policy Decision Point client (RFC0052 versie-B)
 *
 * Stuurt het AuthZEN-versie-B bericht (met `evaluations`-array) ongewijzigd door
 * naar OPA's `data.iwlz.main.response`-endpoint en retourneert de evaluations-array
 * met per-decision resultaten aan de aanroeper (PEP).
 *
 * Single OPA-call. POLICY_MAP en getDenyReason() bestaan niet meer; register-
 * routing en deny-reason-bepaling zitten volledig in opa/policies/main.rego
 * (ITEM-0044). De PDP voert geen pre-checks uit: REGISTER_MISMATCH, SCOPE_MISMATCH
 * en alle per-rule beslissingen komen uit OPA.
 *
 * `context.pip_trace_id` wordt door de PDP toegevoegd (RFC0052 §3.3) zodat OPA's
 * Rego-policies sub-trace kunnen identificeren bij `http.send`-aanroepen naar PIP.
 *
 * Spec-bronnen:
 *   - docs/rfc0052/versie-B-per-regel/RFC0052-versie-B.md §5 (response + PDP-evaluatie-volgorde)
 *   - docs/rfc0052/versie-B-per-regel/RFC0052-versie-B.md §7.3 (reason_admin-codelijst)
 *   - opa/policies/main.rego (entrypoint `data.iwlz.main.response`)
 */

const fetchClient  = require('./fetch-client');
const logger = require('./logger');
const { emitInspector } = require('./inspector');
const { generateTraceId } = require('./tracing');

const OPA_URL     = process.env.OPA_URL     || 'http://opa:8181';
const OPA_TIMEOUT = parseInt(process.env.OPA_TIMEOUT || '3000');
const OPA_RESPONSE_PATH = '/v1/data/iwlz/main/response';

/**
 * evaluateVersieB — versie-B AuthZEN-evaluatie via OPA.
 *
 * Stuurt het volledige versie-B AuthZEN-bericht (subject, action, evaluations,
 * context) door naar OPA. Voegt `context.pip_trace_id` toe vóór verzending.
 *
 * @param {object} authzenVersieB    — AuthZEN-bericht met `evaluations`-array
 *                                      (RFC0052 versie-B §3.5)
 * @param {object} trace             — { traceId, spanId }
 * @param {string} [sourceComponent] — optioneel; ITEM-0058 Fase D. Wanneer
 *                                      truthy wordt `X-Source-Component` toegevoegd
 *                                      aan de uitgaande OPA-request-headers én
 *                                      opgenomen in de emitInspector-events
 *                                      `opa_aanroep`/`opa_resultaat`. De OPA-call
 *                                      bouwt de fetchClient-headers handmatig (niet via
 *                                      downstreamTraceHeaders), dus de toevoeging
 *                                      gebeurt hier direct.
 * @returns {{ evaluations: Array<{decision:boolean, context?:object}>, opa_error?: string }}
 */
async function evaluateVersieB({ authzen, trace = {}, sourceComponent }) {
  const pipTraceId = generateTraceId();
  const opaInput   = {
    ...authzen,
    context: { ...(authzen.context || {}), pip_trace_id: pipTraceId },
  };

  const evaluationsCount = Array.isArray(opaInput.evaluations) ? opaInput.evaluations.length : 0;

  // OPA-request-headers handmatig opbouwen; X-Source-Component alleen toevoegen
  // wanneer de waarde truthy is (gewone portaal-flows blijven onaangetast).
  const opaHeaders = {
    'X-B3-TraceId': trace.traceId || '',
    'X-B3-SpanId':  trace.spanId  || '',
  };
  if (sourceComponent) {
    opaHeaders['X-Source-Component'] = sourceComponent;
  }

  try {
    emitInspector({
      traceId: trace.traceId, spanId: trace.spanId,
      component: 'opa', fase: 'request', type: 'raadpleging', stap: 'opa_aanroep',
      data: {
        endpoint: `${OPA_URL}${OPA_RESPONSE_PATH}`,
        evaluations_count: evaluationsCount,
        pip_trace_id: pipTraceId,
        headers: {
          'Content-Type': 'application/json',
          ...opaHeaders,
        },
        opa_input: opaInput,
        ...(sourceComponent ? { sourceComponent } : {}),
      },
    });

    const response = await fetchClient.post(
      `${OPA_URL}${OPA_RESPONSE_PATH}`,
      { input: opaInput },
      {
        timeout: OPA_TIMEOUT,
        headers: opaHeaders,
      }
    );

    // OPA wikkelt resultaten in { result: <value> }. `data.iwlz.main.response`
    // geeft `{ evaluations: [...] }` terug (main.rego). Bij ontbrekend `result`-veld
    // retourneert OPA `{}` of laat `result` weg.
    const result = response.data?.result;
    const evaluations = Array.isArray(result?.evaluations) ? result.evaluations : [];

    emitInspector({
      traceId: trace.traceId, spanId: trace.spanId,
      component: 'opa', fase: 'response', type: 'raadpleging', stap: 'opa_resultaat',
      data: {
        http_status: response.status,
        evaluations_count: evaluations.length,
        opa_response: response.data,
        ...(sourceComponent ? { sourceComponent } : {}),
      },
    });

    logger.debug('OPA versie-B evaluatie afgerond', {
      evaluations_count: evaluations.length, traceId: trace.traceId,
    });

    return { evaluations };

  } catch (err) {
    logger.error('OPA niet bereikbaar of fout-respons', {
      error: err.message, traceId: trace.traceId, endpoint: OPA_RESPONSE_PATH,
    });
    emitInspector({
      traceId: trace.traceId, spanId: trace.spanId,
      component: 'opa', fase: 'error', type: 'raadpleging', stap: 'interne_fout',
      data: {
        error: err.message,
        endpoint: `${OPA_URL}${OPA_RESPONSE_PATH}`,
        ...(sourceComponent ? { sourceComponent } : {}),
      },
    });
    return { evaluations: [], opa_error: err.message };
  }
}

module.exports = { evaluateVersieB };
