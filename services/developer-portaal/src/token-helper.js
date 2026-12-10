// token-helper.js — Gedeelde token-generatie logica (RFC0014)
// Gebruikt door server.js (API endpoint) en test-wizard runner
'use strict';

const fetchClient = require('./fetch-client');
const { generateSpanId } = require('./tracing');

function detecteerIdType(organisatieId) {
  if (!organisatieId) return null;
  const val = String(organisatieId).trim().toUpperCase();
  if (val === 'CIZ')              return 'CIZ';
  if (/^\d{4}$/.test(val))        return 'uzovi';
  if (/^\d{8}$/.test(val))        return 'agbcode';
  return null;
}

function bepaalScope(doelType, functionaliteit) {
  const func = functionaliteit.toUpperCase();
  if (func === 'REGISTER') {
    if (doelType === 'CIZ')     return 'registers/wlzindicatieregister/indicaties/indicatie:read';
    if (doelType === 'uzovi')   return 'registers/wlzbemiddelingsregister/bemiddelingen/bemiddeling:read';
    if (doelType === 'agbcode') return 'registers/wlzleveringsregister/leveringen/levering:read';
  }
  if (func === 'NOTIFICATIE') {
    if (doelType === 'uzovi')   return 'organisaties/zorgkantoor/notificaties/notificatie:create';
    if (doelType === 'agbcode') return 'organisaties/zorgaanbieder/notificaties/notificatie:create';
  }
  if (func === 'MELDING') {
    if (doelType === 'CIZ')     return 'organisaties/indicatieorgaan/meldingen/melding:create';
    if (doelType === 'uzovi')   return 'organisaties/zorgkantoor/meldingen/melding:create';
    if (doelType === 'agbcode') return 'organisaties/zorgaanbieder/meldingen/melding:create';
  }
  return null;
}

const CIZ_KVK = '62253778';

function bepaalSub(afzenderType, afzenderOrganisatieId) {
  // CIZ wordt herkend aan zijn KVK-nummer (RFC0008 §3.3.1, afsprakenstelsel
  // §2.2.1): PEP en auth-server leiden de rol CIZ af uit sub 'kvk:'. Met sub
  // 'CIZ' had het token geen rol en weigerde de PEP elke raadpleging.
  if (afzenderType === 'CIZ')     return `kvk:${CIZ_KVK}`;
  if (afzenderType === 'uzovi')   return `uzovi:${afzenderOrganisatieId}`;
  if (afzenderType === 'agbcode') return `agbcode:${afzenderOrganisatieId}`;
  return afzenderOrganisatieId;
}

// ── ITEM-0166 Fase B AC B9 · mock-audience per doelType ─────────────
// De playground-route `/api/token/genereer` in `server.js` gebruikt deze
// helper wanneer `useMock: true` is meegestuurd bij een REGISTER-raadpleging.
// De audience wordt dan de mock-resource-URL van het register dat past bij
// het doelOrganisatieId-type. Voor elk ander gebruik (`useMock` afwezig of
// `false`, of `functionaliteit !== 'REGISTER'`) geldt het bestaande gedrag
// (audience = `resourceEndpointuri` uit het sandbox-adresboek).
//
// Registerkeuze uit `doelType` (retourwaarden van `detecteerIdType`):
//   'CIZ'     → indicatieregister    → MOCK_INDICATIEREGISTER_URL
//   'uzovi'   → bemiddelingsregister → MOCK_BEMIDDELINGSREGISTER_URL
//   'agbcode' → leveringsregister    → MOCK_LEVERINGSREGISTER_URL
//
// LET OP — casing: `detecteerIdType` retourneert lower-case (`'uzovi'`,
// `'agbcode'`); de sleutels van deze map MOETEN daaraan lijnen. Een eerdere
// implementatie in `server.js` gebruikte `UZOVI`/`AGB` als sleutels en viel
// daardoor stil terug op de sandbox-URL (bug uit ITEM-0166 test-verslag).
function bepaalMockAudienceUrl(doelType) {
  if (doelType === 'CIZ') {
    return process.env.MOCK_INDICATIEREGISTER_URL
      || 'http://developer-portaal:3010/mock/ir/graphql';
  }
  if (doelType === 'uzovi') {
    return process.env.MOCK_BEMIDDELINGSREGISTER_URL
      || 'http://developer-portaal:3010/mock/br/graphql';
  }
  if (doelType === 'agbcode') {
    return process.env.MOCK_LEVERINGSREGISTER_URL
      || 'http://developer-portaal:3010/mock/lr/graphql';
  }
  return null;
}

// ── Echte registers voor de Playground (stap 1 van "echte registers leidend") ──
// De sandbox-kant van het adresboek wijst `{AGB}_REGISTER_TST` standaard
// naar de mock-LR, omdat de ketentest-reis daar (nog) op draait. De
// Playground raadpleegt sinds deze stap de echte registers: met
// `useEcht: true` wordt een audience die naar de sandbox-mock wijst
// vervangen door het echte register. Een audience van een leverancier
// (eigen LR, geregistreerd via Software aansluiten) blijft staan.
function bepaalEchteAudienceUrl(doelType) {
  if (doelType === 'CIZ') {
    return process.env.INDICATIEREGISTER_RESOURCE_URL || 'http://indicatieregister:4001/graphql';
  }
  if (doelType === 'uzovi') {
    return process.env.BEMIDDELINGSREGISTER_RESOURCE_URL || 'http://bemiddelingsregister:3003/graphql';
  }
  if (doelType === 'agbcode') {
    return process.env.LEVERINGSREGISTER_RESOURCE_URL || 'http://leveringsregister:3006/graphql';
  }
  return null;
}

function naarEchteAudience(audience, doelType) {
  const mock = bepaalMockAudienceUrl(doelType);
  if (!audience || audience !== mock) return audience;
  return bepaalEchteAudienceUrl(doelType) || audience;
}

// Genereer een token intern (zonder HTTP request/response)
// Retourneert { access_token, _meta: { gegevensdienstId, tokenEndpoint, audience, scope, sub } }
// X-B3-headers voor één downstream-call binnen een bestaande trace (RFC0022a):
// zelfde trace-ID, eigen span-ID uit de OpenTelemetry SDK (§3.1.1).
// Zonder (geldig) trace-ID: geen headers.
function b3Headers(traceId) {
  if (!/^[0-9a-f]{32}$/.test(String(traceId || '')) || /^0+$/.test(traceId)) return {};
  return {
    'x-b3-traceid': traceId,
    'x-b3-spanid':  generateSpanId(),
    'x-b3-sampled': '1',
  };
}

// traceId (optioneel): adresboek-lookup en tokenaanvraag horen dan bij die trace.
async function generateTokenInternal({ doelOrganisatieId, functionaliteit, afzenderOrganisatieId, expires_in }, { adresboekUrl, traceId }) {
  const doelType     = detecteerIdType(doelOrganisatieId);
  const afzenderType = detecteerIdType(afzenderOrganisatieId);

  if (!doelType)     throw new Error(`doelOrganisatieId '${doelOrganisatieId}' niet herkend`);
  if (!afzenderType) throw new Error(`afzenderOrganisatieId '${afzenderOrganisatieId}' niet herkend`);

  const scope = bepaalScope(doelType, functionaliteit);
  if (!scope) throw new Error(`Geen geldige scope voor ${doelType} + ${functionaliteit}`);

  // Adresboek-lookup
  const gegevensdienstId = `${doelOrganisatieId.toUpperCase()}_${functionaliteit.toUpperCase()}_TST`;
  let service;
  try {
    const abResp = await fetchClient.get(`${adresboekUrl}/services/${encodeURIComponent(gegevensdienstId)}`, { headers: b3Headers(traceId) });
    service = abResp.data;
  } catch (err) {
    throw new Error(`Adresboek-lookup mislukt voor '${gegevensdienstId}': ${err.response?.data?.error || err.message}`);
  }

  const tokenEndpointuri = service.tokenEndpoint?.tokenEndpointuri;
  const func = functionaliteit.toUpperCase();
  const systeemrol = service.systeemrollen?.find(r =>
    r.systeemrolcode.toUpperCase().startsWith(func)
  );
  const audience = systeemrol?.resourceEndpoint?.resourceEndpointuri;

  if (!tokenEndpointuri || !audience) {
    throw new Error(`Adresboek-entry '${gegevensdienstId}' is incompleet: tokenEndpoint of resourceEndpoint ontbreekt`);
  }

  const sub = bepaalSub(afzenderType, afzenderOrganisatieId);

  const tokenBody = {
    grant_type:   'client_credentials',
    scope,
    audience,
    access_token: { sub },
    ...(expires_in ? { expires_in: parseInt(expires_in) } : {}),
  };

  try {
    const tokenResp = await fetchClient.post(tokenEndpointuri, tokenBody, {
      headers: {
        'Content-Type': 'application/json',
        'x-client-id':  'developer-portaal',
        ...b3Headers(traceId),
      }
    });

    return {
      ...tokenResp.data,
      _meta: { gegevensdienstId, tokenEndpoint: tokenEndpointuri, audience, scope, sub }
    };
  } catch (err) {
    throw new Error(`Token-aanvraag mislukt: ${err.response?.data?.error || err.message}`);
  }
}

module.exports = {
  b3Headers,
  detecteerIdType,
  bepaalScope,
  bepaalSub,
  bepaalMockAudienceUrl,
  bepaalEchteAudienceUrl,
  naarEchteAudience,
  generateTokenInternal,
};
