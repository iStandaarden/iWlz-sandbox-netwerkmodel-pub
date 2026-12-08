'use strict';
// ═══════════════════════════════════════════════════════════════════
// mock-adresboek.js — adresboek-compatible dienstenlijst voor de OPA/PIP-
// cross-register-lookup in mock-modus (ITEM-0071).
// ───────────────────────────────────────────────────────────────────
// De PEP zet bij de lean-sandbox `/-mock`-routes `context.pip_adresboek_url`
// op de basisURL van dit portaal (`http://developer-portaal:3010/mock/
// adresboek`). helpers.rego bouwt de URL als `sprintf("%s/services",
// [_adresboek_url])` → GET komt hier binnen. De keten:
//
//   1. GET /mock/adresboek/services  → dit endpoint
//   2. POST http://auth-server:4002/token (client-credentials)  → echte
//      auth-server, `tokenEndpointuri` per entry uit deze respons
//   3. POST http://developer-portaal:3010/mock/{br,ir,lr}/graphql  →
//      mock-graphql.js (geen auth-check op de mock)
//
// Contract (spiegelt services/adresboek/data/iwlz_services.json + de vorm
// die helpers.rego uit een entry leest):
//   - electronicServices[].authorizationEndpoint.authorizationEndpointuri
//     wijst naar `http://developer-portaal:3010/mock/{br,ir,lr}/graphql`.
//     `_pip_filtered_entries` filtert op `contains(uri, "/br/graphql")` etc.
//     Deze URL bevat de substring `/br/graphql` (idem IR, LR) zodat het
//     filter matcht.
//   - electronicServices[].tokenEndpoint.tokenEndpointuri wijst naar de
//     echte auth-server (`http://auth-server:4002/token`) — dezelfde die de
//     echte routes gebruiken. De client-credentials-flow verloopt identiek;
//     de audience-verplichting van RFC0014 §4.1.3 blijft gehandhaafd.
//   - systeemrollen[0].systeemrolcode == "REGISTER" — vereist door
//     `_pip_filtered_entries` (dubbele check: systeemrol én pad).
//
// De mock-GraphQL-endpoints in mock-graphql.js accepteren elke Bearer-token
// (geen tokenvalidatie) zodat de derde stap onvoorwaardelijk slaagt. Zo krijgt
// de PIP-drietraps bij IRA0003/LRA0005 een match_count >= 1 terug uit de
// fixtures → allow → PEP mock-modus geeft IR/LR fixture-data.
// ═══════════════════════════════════════════════════════════════════

const REGISTERS = [
  { code: 'br', weergavenaam: 'Mock Wlz Bemiddelingsregister' },
  { code: 'ir', weergavenaam: 'Mock Wlz Indicatieregister' },
  { code: 'lr', weergavenaam: 'Mock Wlz Leveringsregister' },
];

/**
 * Bouw één adresboek-entry voor een register-code (br|ir|lr).
 *
 * @param {string} code           — 'br' | 'ir' | 'lr'
 * @param {string} weergavenaam   — mensleesbaar label
 * @param {string} mockBase       — basis-URL van dit portaal (Docker-netwerk)
 * @param {string} authTokenUrl   — token-endpoint van de auth-server
 * @returns {object}              — adresboek-electronicServices-entry
 */
function buildEntry(code, weergavenaam, mockBase, authTokenUrl) {
  const url = `${mockBase}/mock/${code}/graphql`;
  return {
    description:       `MOCK OMGEVING (ITEM-0071) - ${weergavenaam}`,
    gegevensdienstId:  `MOCK_${code.toUpperCase()}_TST`,
    weergavenaam,
    authorizationEndpoint: { authorizationEndpointuri: url },
    tokenEndpoint:         { tokenEndpointuri:        authTokenUrl },
    systeemrollen: [{
      systeemrolcode: 'REGISTER',
      resourceEndpoint: { resourceEndpointuri: url },
    }],
  };
}

/**
 * Bouw de volledige mock-adresboek-respons.
 *
 * @param {object} [opts]
 * @param {string} [opts.mockBase]     — default `http://developer-portaal:3010`
 * @param {string} [opts.authTokenUrl] — default `http://auth-server:4002/token`
 * @returns {object} — { _comment, _totaal, electronicServices: [...] }
 */
function buildAdresboekResponse({
  mockBase     = process.env.MOCK_BASE      || 'http://developer-portaal:3010',
  authTokenUrl = process.env.AUTH_TOKEN_URL || 'http://auth-server:4002/token',
} = {}) {
  const entries = REGISTERS.map((r) =>
    buildEntry(r.code, r.weergavenaam, mockBase, authTokenUrl));
  return {
    _comment: 'Mock-adresboek voor lean GraphQL Playground PEP-modus (ITEM-0071)',
    _totaal:  entries.length,
    electronicServices: entries,
  };
}

/**
 * Monteer het `GET /mock/adresboek/services`-endpoint op een Express-app.
 */
function mount(app) {
  app.get('/mock/adresboek/services', (_req, res) => {
    res.json(buildAdresboekResponse());
  });
}

module.exports = { mount, buildAdresboekResponse, buildEntry, REGISTERS };
