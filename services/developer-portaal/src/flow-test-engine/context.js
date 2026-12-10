// ═══════════════════════════════════════════════════════════════════
// context.js — Bouwt uitvoer-context per flow-run (ITEM-0073 Fase A)
// ───────────────────────────────────────────────────────────────────
// Per flow-run krijgt de engine een ctx-object mee. ctx bevat:
//   - mode:              'echt' | 'gefaked'
//   - lrAan:             boolean (LR-schakelaar, AC-3)
//   - pepMockBaseUrl:    basis-URL van de PEP; het pad volgt uit ../register-wereld.js
//                        (/{ir,br,lr}/graphql, of -mock met REGISTER_WERELD=mock)
//   - authServerUrl:     URL van de sandbox auth-server
//   - adresboekUrl:      URL van het adresboek
//   - devPortalUrl:      URL van dit developer-portaal (waar de virtuele-ZA
//                        notificatie-ontvanger draait: /api/flowtest/ontvang-notificatie)
//   - fixtures:          ingebouwde voorbeelddata (ir/br/lr/registry)
//   - stubs:             stub-functies (alleen in gefaked-modus)
//   - httpClient:        fetchClient (injecteerbaar voor unit-tests)
//
// Ontwerpregel AC-4 & AC-8: in 'echt'-modus verloopt de notificatieketen
// via adresboek → token → PEP `/notificatie`, en de raadplegingen via
// PEP-mock-routes (`/{register}-mock/graphql`) met een echt AGB-token.
// In 'gefaked'-modus stubben we adresboek/token/PEP-notificatie én gaan
// de raadplegingen NIET naar de PEP-mock (die zou de stub-token bij
// signature-validatie verwerpen — HTTP 401, zie ITEM-0073-test.md).
// In plaats daarvan wire't de context een auto-httpClient
// (`gefaked-httpclient.js`) in die uit de fixtures antwoordt. Callers
// mogen alsnog eigen `httpClient` injecteren (test-mocks) — die wint dan.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const stubs = require('./stubs');
const { bouwGefakedHttpClient } = require('./gefaked-httpclient');

const DEFAULT_PEP_MOCK_BASE = process.env.PEP_URL       || 'http://pep:4004';
const DEFAULT_AUTH_URL      = process.env.NID_AUTH_URL  || 'http://auth-server:4002';
const DEFAULT_ADRESBOEK_URL = process.env.ADRESBOEK_URL || 'http://adresboek:4000';
const DEFAULT_DEV_URL       = process.env.DEV_PORTAL_URL || 'http://developer-portaal:3010';

function ladenFixtures() {
  try {
    return require('../fixtures');
  } catch {
    return { registry: {}, ir: {}, br: {}, lr: {} };
  }
}

function bouwContext({
  mode,
  lrAan,
  pepMockBaseUrl,
  authServerUrl,
  adresboekUrl,
  devPortalUrl,
  fixtures,
  httpClient,
} = {}) {
  if (mode !== 'echt' && mode !== 'gefaked') {
    throw new Error(`bouwContext: onbekende mode '${mode}'`);
  }
  if (typeof lrAan !== 'boolean') {
    throw new Error(`bouwContext: lrAan (boolean) verplicht (kreeg: ${typeof lrAan})`);
  }

  // Auto-httpClient voor gefaked-modus: zorgt dat raadplegingen in de
  // PRODUCTIE-executiepaden (`/api/flowtest/run` én CLI) NIET naar de
  // echte PEP-mock-routes gaan (die zouden de stub-JWT verwerpen), maar
  // uit de fixtures worden bediend. Test-callers die zelf een httpClient
  // injecteren (unit-tests met `stubHttp`) blijven ongewijzigd — hun
  // injectie wint.
  const effectiefHttpClient = httpClient
    || (mode === 'gefaked' ? bouwGefakedHttpClient() : null);

  const ctx = {
    mode,
    lrAan,
    pepMockBaseUrl: pepMockBaseUrl || DEFAULT_PEP_MOCK_BASE,
    authServerUrl:  authServerUrl  || DEFAULT_AUTH_URL,
    adresboekUrl:   adresboekUrl   || DEFAULT_ADRESBOEK_URL,
    devPortalUrl:   devPortalUrl   || DEFAULT_DEV_URL,
    fixtures:       fixtures || ladenFixtures(),
    httpClient:     effectiefHttpClient,     // gefaked: auto-httpClient; echt: null → runner valt terug op fetchClient
    stubs:          null,
  };

  if (mode === 'gefaked') {
    ctx.stubs = {
      token:           stubs.fakedToken,
      adresboekEntry:  stubs.fakedAdresboekEntry,
      pepResponse:     stubs.fakedPepResponse,
    };
  }

  return ctx;
}

module.exports = {
  bouwContext,
  DEFAULT_PEP_MOCK_BASE,
  DEFAULT_AUTH_URL,
  DEFAULT_ADRESBOEK_URL,
  DEFAULT_DEV_URL,
};
