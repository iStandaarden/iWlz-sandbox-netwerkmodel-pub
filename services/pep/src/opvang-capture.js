'use strict';
/**
 * opvang-capture.js — Fire-and-forget capture-hook voor de opvang-route
 * (ITEM-0077 Fase 2).
 *
 * De opvang-route `/br-opvang/graphql` is architectureel een variant van
 * `/br-mock/graphql`: dezelfde volledige middleware-keten (mTLS, token, scope-
 * check, PDP versie-B, veld-autorisatie, forward naar fixture-mock), plus een
 * fire-and-forget capture-POST ná ontvangst van de proxy-response en vóór
 * terugsturen naar de client. Dit module bevat de zuivere helpers zodat ze
 * unit-testbaar zijn zonder een volledige Express-omgeving of PDP-stub.
 *
 * Ontwerp-invariant (GAP-1 opgelost in QA-refinement): PEP kent GEEN
 * `correlatieVar` — die kennis leeft in de flow-definitie (developer-portaal).
 * De capture-body bevat daarom uitsluitend `agb + request + response`; de
 * opvang-runner past `correlatieVar` toe op de buffer.
 *
 * Fire-and-forget-eigenschap: niet-bereikbare ontvanger logt `warn` maar
 * blokkeert NOOIT de terugkeer van de proxy-response naar de leverancier
 * (geen 5xx als de ontvanger down is). De Promise wordt ge-`.catch()` om
 * unhandled rejections te voorkomen.
 */

const fetchClient = require('./fetch-client');

/**
 * Extraheer de AGB-code uit een JWT `sub`-claim volgens iWlz-conventie.
 * `agbcode:<AGB>` → `<AGB>`. Andere patronen → null.
 *
 * @param {string|null|undefined} sub
 * @returns {string|null}
 */
function extractAgbUitSub(sub) {
  if (typeof sub !== 'string') return null;
  const m = sub.match(/^agbcode:(.+)$/);
  return m ? m[1] : null;
}

/**
 * Bouw de capture-entry uit de request- en proxy-context. Puur (geen HTTP).
 *
 * `entry.response.data` bevat de INNER GraphQL data-node (`resp.data.data`),
 * NIET de volledige HTTP-/GraphQL-envelope. Reden: de opvang-runner en de
 * simulatie (`raadpleger.js` regel 357) passen `jsonpad` toe op de inner data
 * (`resp.data?.data`). Het chain-pad in de flow-definitie (bijv.
 * `bemiddelingspecificatie[0].bemiddeling.wlzIndicatieID` in FLOW-ZA-01) is
 * relatief aan die inner data-node. Zonder deze uitpak zou stap 1 wel als
 * `ontvangen_geldig` gerapporteerd worden, maar zou chain-extractie voor
 * stap 3 mislukken (`response.data.bemiddelingspecificatie` bestaat immers
 * niet — het pad zit één niveau dieper). Zie ITEM-0080.
 *
 * Fallback-keten:
 *   - `proxyResult.data.data` bestaat (GraphQL happy-path) → inner data
 *   - `proxyResult.data.data` is undefined (niet-GQL body, foutbody zonder
 *      `data`-prop, of `errors: [...]` zonder `data`) → volledige body
 *   - `proxyResult` of `proxyResult.data` is null/undefined → null
 *
 * @param {object} arg
 * @param {string|null} arg.agb        — AGB-code uit JWT sub-claim (mag null).
 * @param {string}      arg.register   — 'bemiddelingsregister' | 'indicatieregister' | ...
 * @param {object}      arg.req        — Express req (leest body.query, body.variables, headers).
 * @param {object}      arg.proxyResult — { status, data } uit proxyRequest;
 *   `data` is doorgaans een GraphQL-envelope `{ data: {...}, errors?: [...] }`.
 * @param {string}      [arg.capturedAt] — ISO-timestamp (default: now).
 * @returns {object}
 */
function bouwCaptureEntry({ agb, register, req, proxyResult, capturedAt }) {
  // ITEM-0080: pak de GraphQL-envelope uit zodat `entry.response.data` de
  // inner data-node is (consistent met de opvang-runner en simulatie). De
  // `??`-fallback vangt niet-GQL en fout-bodies veilig af.
  const responseData =
    proxyResult?.data?.data
      ?? proxyResult?.data
      ?? null;
  // ITEM-0193 — bewaar de VOLLEDIGE inbound-headers (inclusief Authorization
  // en overige headers). Voorheen bewaarden we alleen de drie X-B3-tracing-
  // headers, waardoor de losse-situatie-testen-UI de "Jouw software"-cel voor
  // Token en Headers niet kon vullen (zie AC-6 en scope-uitbreiding sectie 3).
  // De drie X-B3-keys blijven expliciet aanwezig met null-fallback zodat de
  // bestaande contracten (`x-b3-traceid` altijd een key, zie ITEM-0137 fase 3
  // `_opvangTransparantieVoorStap`) niet breken op requests zonder tracing.
  // Express lowercased headers, dus `authorization`-key is de norm.
  const inboundHeaders = { ...(req?.headers || {}) };
  inboundHeaders['x-b3-traceid'] = req?.headers?.['x-b3-traceid'] || null;
  inboundHeaders['x-b3-spanid']  = req?.headers?.['x-b3-spanid']  || null;
  inboundHeaders['x-b3-sampled'] = req?.headers?.['x-b3-sampled'] || null;
  return {
    agb,
    register,
    request: {
      query:     req?.body?.query || null,
      variables: req?.body?.variables || {},
      headers: inboundHeaders,
    },
    response: {
      status: proxyResult?.status ?? null,
      data:   responseData,
    },
    capturedAt: capturedAt || new Date().toISOString(),
  };
}

/**
 * Verstuur de capture-entry fire-and-forget. Retourneert de fetchClient-Promise
 * (voor test-injectie), maar de call-site MOET niet `await` gebruiken —
 * fire-and-forget-semantiek.
 *
 * @param {string} url          — capture-hook URL
 * @param {object} entry        — resultaat van `bouwCaptureEntry`
 * @param {object} [opts]
 * @param {object} [opts.http]  — fetchClient-achtige instance (default: fetchClient)
 * @param {object} [opts.headers] — extra headers (bv. downstreamTraceHeaders)
 * @param {number} [opts.timeoutMs] — default 2000
 * @param {object} [opts.logger]  — logger.warn(msg, ctx) bij fout
 * @returns {Promise}
 */
function verstuurCaptureEntry(url, entry, opts = {}) {
  const http = opts.http || fetchClient;
  const headers = {
    'Content-Type': 'application/json',
    ...(opts.headers || {}),
  };
  const timeout = typeof opts.timeoutMs === 'number' ? opts.timeoutMs : 2000;
  const p = http.post(url, entry, {
    headers,
    timeout,
    validateStatus: () => true,
  });
  // Absorbeer errors zodat een crash van de ontvanger de leverancier-request
  // niet doet falen. Test-caller kan de Promise inspecteren via de retour.
  return p.catch(err => {
    if (opts.logger && typeof opts.logger.warn === 'function') {
      opts.logger.warn('PEP opvang-capture-hook onbereikbaar', {
        captureHookUrl: url,
        error: err.message,
      });
    }
    return { status: null, data: null, error: err.message };
  });
}

module.exports = {
  extractAgbUitSub,
  bouwCaptureEntry,
  verstuurCaptureEntry,
};
