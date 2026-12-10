// ═══════════════════════════════════════════════════════════════════
// outbound.js — Richting-(a) outbound-haak (ITEM-0072 Fase B)
// ───────────────────────────────────────────────────────────────────
// Wanneer een bronhouder-CT-test de sandbox als tegenpartij inzet, moet
// hij het LR-resource-endpoint van de leverancier kunnen aanroepen. Deze
// helper wraps de OAuth 2.0 client-credentials-flow + de daaropvolgende
// GraphQL POST met Bearer-token.
//
// Config-bron (AC-10):
//   leverancierConfig = { resourceUrl, tokenUrl, agb }
//
// Wanneer een of meer velden ontbreken bij een bronhouder-test, slaat de
// runner de test over (status 'overgeslagen', reden 'leverancierConfig
// ontbreekt') — NIET fail (AC-10).
//
// De outbound-client is bewust minimaal (geen retry, geen mTLS): dit is
// een sandbox-harness voor conformiteits-checks, geen productie-client.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const fetchClient = require('../fetch-client');

class LeverancierConfigOntbreektError extends Error {
  constructor(missing) {
    super(`leverancierConfig ontbreekt: ${missing.join(', ')}`);
    this.name = 'LeverancierConfigOntbreektError';
    this.code = 'LEVERANCIER_CONFIG_ONTBREEKT';
    this.missing = missing;
  }
}

function valideerLeverancierConfig(config) {
  const vereist = ['resourceUrl', 'tokenUrl', 'agb'];
  const missing = vereist.filter(k => !config || !config[k]);
  if (missing.length) throw new LeverancierConfigOntbreektError(missing);
}

function heeftVolledigeLeverancierConfig(config) {
  try {
    valideerLeverancierConfig(config);
    return true;
  } catch {
    return false;
  }
}

function createOutboundClient(leverancierConfig, { httpClient } = {}) {
  const client = httpClient || fetchClient;

  async function verkrijgToken({ scope, audience }) {
    valideerLeverancierConfig(leverancierConfig);
    const resp = await client.post(leverancierConfig.tokenUrl, {
      grant_type: 'client_credentials',
      scope,
      audience,
    }, {
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': 'conformiteits-checker',
      },
      validateStatus: () => true,
      timeout: 10000,
    });
    if (resp.status < 200 || resp.status >= 300) {
      throw new Error(`Token-aanvraag bij leverancier mislukt: HTTP ${resp.status}`);
    }
    return resp.data.access_token;
  }

  async function graphql(query, variables = {}, { scope, audience } = {}) {
    valideerLeverancierConfig(leverancierConfig);
    const token = await verkrijgToken({
      scope:    scope    || 'registers/wlzleveringsregister/leveringen/levering:read',
      audience: audience || leverancierConfig.resourceUrl,
    });
    const resp = await client.post(leverancierConfig.resourceUrl, { query, variables }, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      validateStatus: () => true,
      timeout: 10000,
    });
    return { status: resp.status, data: resp.data };
  }

  return { verkrijgToken, graphql, config: leverancierConfig };
}

module.exports = {
  createOutboundClient,
  valideerLeverancierConfig,
  heeftVolledigeLeverancierConfig,
  LeverancierConfigOntbreektError,
};
