// ═══════════════════════════════════════════════════════════════════
// context.js — Bouwt ctx-object per test (ITEM-0072 Fase A + B)
// ───────────────────────────────────────────────────────────────────
// Per test-uitvoering krijgt de fn een ctx-object mee. ctx bevat:
//   - mode:              'echt' | 'gefaked'
//   - pepMockBaseUrl:    URL van de PEP-mock-routes (/{ir,br,lr}-mock)
//   - authServerUrl:     URL van de sandbox auth-server
//   - devPortalUrl:      URL van dit developer-portaal (voor /api/token/genereer)
//   - leverancierConfig: { resourceUrl, tokenUrl, agb } of null
//   - fixtures:          ingebouwde voorbeelddata (ir/br/lr/registry)
//   - outbound:          outbound-client voor richting-(a) (null bij afnemer-modus)
//   - stubs:             stub-functies (alleen in gefaked-modus)
//
// Ontwerpregel AC-6: de harness raakt in echt-modus NOOIT de echte
// register-endpoints (/ir/graphql, /br/graphql, /lr/graphql). ctx
// biedt alleen `pepMockBaseUrl`; de test-fns MOETEN dit gebruiken.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const stubs = require('./stubs');

// Fase B introduceert outbound.js; hier lazy geladen zodat context.js ook
// zonder outbound-module functioneel is voor pure Fase A-use.
let _createOutboundClient = null;
function loadCreateOutboundClient() {
  if (_createOutboundClient) return _createOutboundClient;
  try { _createOutboundClient = require('./outbound').createOutboundClient; }
  catch { _createOutboundClient = null; }
  return _createOutboundClient;
}

function bouwContext({
  mode,
  pepMockBaseUrl,
  authServerUrl,
  devPortalUrl,
  leverancierConfig,
  fixtures,
  httpClient,
}) {
  if (mode !== 'echt' && mode !== 'gefaked') {
    throw new Error(`bouwContext: onbekende mode '${mode}'`);
  }

  const ctx = {
    mode,
    pepMockBaseUrl,
    authServerUrl,
    devPortalUrl,
    leverancierConfig: leverancierConfig || null,
    fixtures,
    outbound: null,
    stubs: null,
  };

  const createOutboundClient = loadCreateOutboundClient();
  if (createOutboundClient && leverancierConfig && leverancierConfig.resourceUrl && leverancierConfig.tokenUrl) {
    ctx.outbound = createOutboundClient(leverancierConfig, { httpClient });
  }

  if (mode === 'gefaked') {
    ctx.stubs = {
      token:           stubs.fakedToken,
      adresboekEntry:  stubs.fakedAdresboekEntry,
      pepResponse:     stubs.fakedPepResponse,
      nestedJwt:       stubs.fakedNestedJwt,
    };
  }

  return ctx;
}

module.exports = { bouwContext };
