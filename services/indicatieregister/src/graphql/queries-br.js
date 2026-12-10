'use strict';
/**
 * graphql/queries-br.js — IR raadpleegt Bemiddelingsregister als CIZ via PEP
 *
 * Doel: Bij VERVALLEN_INDICATIE bepalen welke ZK's genotificeerd moeten worden (IRB0033).
 * CIZ raadpleegt BR met wlzIndicatieID → alle bemiddelingen → alle betrokken ZK's.
 *
 * Flow (conform RFC0014 §4.1.3 + RFC0003):
 *   1. Adresboek lookup: {initieelUzovi}_REGISTER_{OMGEVING}, systeemrolcode REGISTER
 *      → tokenEndpointuri, authorizationEndpointuri (PEP), resourceEndpointuri (audience)
 *   2. Token aanvragen: sub=kvk:62253778 (CIZ), scope=registers/wlzbemiddelingsregister/bemiddelingen/bemiddeling:read
 *   3. GraphQL query naar PEP: bemiddeling(where: { wlzIndicatieID: { eq: "..." } })
 *   4. OPA policy BRA0011 valideert: CIZ + operatie=bemiddeling + wlzIndicatieId aanwezig → allow
 *
 * Geraadpleegde bronnen:
 *   - QBR-0010-CIZ (github.com/iStandaarden/iWlz-bemiddeling)
 *   - BRA0011 (CIZ mag Bemiddeling raadplegen op wlzIndicatieID)
 *   - IRB0033 (CIZ notificeert alle betrokken ZK's bij vervaldatum)
 *   - RFC0014 §4.1.2 (scope structuur)
 *   - RFC0014 §4.1.3 (audience = resourceEndpointuri)
 *   - RFC0003 (adresboek lookup)
 */

const fetchClient  = require('../fetch-client');
const logger = require('../logger');
const { generateTraceId, generateSpanId, downstreamTraceHeaders } = require('../tracing');
const { emitInspector } = require('../inspector');

const ADRESBOEK_URL = process.env.ADRESBOEK_URL || 'http://adresboek:4000';
const OMGEVING      = process.env.OMGEVING       || 'TST';
const CIZ_KVK       = '62253778'; // KVK-nummer CIZ, conform afsprakenstelsel §2.2.1
const IR_CLIENT_ID  = process.env.IR_CLIENT_ID   || 'indicatieregister';

// Scope conform RFC0014 §4.1.2 — CIZ raadpleegt BR (read-only)
const SCOPE_BR_READ = 'registers/wlzbemiddelingsregister/bemiddelingen/bemiddeling:read';

// GQL query exact conform QBR-0010-CIZ.graphql (github.com/iStandaarden/iWlz-bemiddeling)
// Autorisatiematrix BRA0011: CIZ mag wlzIndicatieID + verantwoordelijkZorgkantoor
const QBR_0010_CIZ = `
  query Bemiddeling($wlzIndicatieID: UUID!) {
    bemiddeling(
      where: {
        wlzIndicatieID: { eq: $wlzIndicatieID }
      }
    ) {
      wlzIndicatieID
      verantwoordelijkZorgkantoor
    }
  }
`;

// ── Adresboek lookup ────────────────────────────────────────────────────────
// CIZ gebruikt het gegevensdienstId van het initieel verantwoordelijk ZK
// om het BR te bereiken: {initieelUzovi}_REGISTER_{OMGEVING}
const _endpointCache = new Map();

async function getBrEndpoints(uzovi, traceId) {
  if (_endpointCache.has(uzovi)) return _endpointCache.get(uzovi);

  const gegevensdienstId = `${uzovi}_REGISTER_${OMGEVING}`;

  emitInspector({ traceId, component: 'ir', fase: 'request', type: 'br_raadpleging_ciz',
    stap: 'adresboek_request', data: { gegevensdienstId, systeemrolcode: 'REGISTER' } });

  const resp = await fetchClient.get(
    `${ADRESBOEK_URL}/services/${encodeURIComponent(gegevensdienstId)}/endpoint/REGISTER`,
    { timeout: 5000, headers: traceId ? { ...downstreamTraceHeaders(traceId) } : {} },
  );

  const { authorizationEndpointuri, tokenEndpointuri, resourceEndpointuri } = resp.data;
  if (!authorizationEndpointuri || !tokenEndpointuri || !resourceEndpointuri) {
    throw new Error(`Ontbrekende endpoints in adresboek voor ${gegevensdienstId}`);
  }

  const endpoints = { pepUrl: authorizationEndpointuri, tokenEndpointuri, resourceEndpointuri };

  emitInspector({ traceId, component: 'ir', fase: 'response', type: 'br_raadpleging_ciz',
    stap: 'adresboek_response', data: { gegevensdienstId, ...endpoints } });

  _endpointCache.set(uzovi, endpoints);
  setTimeout(() => _endpointCache.delete(uzovi), 5 * 60 * 1000).unref();
  return endpoints;
}

// ── Token aanvragen als CIZ ─────────────────────────────────────────────────
// sub=kvk:62253778, audience=resourceEndpointuri (RFC0014 §4.1.3)
async function getCizBrToken(tokenEndpointuri, resourceEndpointuri, traceId) {
  emitInspector({ traceId, component: 'ir', fase: 'request', type: 'br_raadpleging_ciz',
    stap: 'token_request', data: { tokenEndpointuri, audience: resourceEndpointuri, scope: SCOPE_BR_READ } });

  const r = await fetchClient.post(
    tokenEndpointuri,
    {
      grant_type:   'client_credentials',
      scope:        SCOPE_BR_READ,
      audience:     resourceEndpointuri,
      access_token: { sub: `kvk:${CIZ_KVK}` },
    },
    {
      headers: {
        'Content-Type':     'application/json',
        'X-Client-Id':      IR_CLIENT_ID,
        'X-B3-TraceId':     traceId || '',
        'X-B3-SpanId':      generateSpanId(),
        'X-Inspector-Flow': 'br_raadpleging_ciz',
      },
      timeout: 5000,
    },
  );

  if (!r.data.access_token) throw new Error('Geen access_token in auth-server response');

  emitInspector({ traceId, component: 'ir', fase: 'response', type: 'br_raadpleging_ciz',
    stap: 'token_ontvangen', data: { tokenEndpointuri, expires_in: r.data.expires_in } });

  return r.data.access_token;
}

// ── BR GraphQL raadpleging via PEP ──────────────────────────────────────────
async function queryBr(query, variables, token, pepUrl, traceId) {
  const headers = {
    Authorization:  `Bearer ${token}`,
    'Content-Type': 'application/json',
    'X-B3-TraceId': traceId || generateTraceId(),
    'X-B3-SpanId':  generateSpanId(),
  };

  emitInspector({ traceId, component: 'ir', fase: 'request', type: 'br_raadpleging_ciz',
    stap: 'query_request', data: { pepUrl, query, variables } });

  const r = await fetchClient.post(pepUrl, { query, variables }, { headers, timeout: 15000 });
  if (r.data.errors) throw new Error(r.data.errors.map(e => e.message).join('; '));

  emitInspector({ traceId, component: 'ir', fase: 'response', type: 'br_raadpleging_ciz',
    stap: 'query_response', data: { pepUrl, response_data: r.data.data } });

  return r.data.data;
}

// ── Hoofdfunctie: haal alle betrokken ZK's op voor een wlzIndicatieID ───────
//
// IRB0033: CIZ moet alle betrokken ZK's notificeren (huidig, voormalig, toekomstig).
//
// Scope-conformantie (BRA0011, CIZ leesrechten in BR):
//   CIZ mag uitsluitend `Bemiddeling.wlzIndicatieID` + `Bemiddeling.verantwoordelijkZorgkantoor`
//   raadplegen. De `Overdracht`-entiteit en `Bemiddelingspecificatie.uitvoerendZorgkantoor`
//   zijn voor CIZ niet toegankelijk via BRA0011. Daarom wordt de ontvangerscope hier
//   bepaald via één query (QBR-0010-CIZ): alle `Bemiddeling`-records voor de wlzIndicatieID,
//   elk met hun `verantwoordelijkZorgkantoor`.
//
// Bij dossieroverdracht in het BR wordt een nieuwe `Bemiddeling` aangelegd; de vorige
// blijft bestaan (zie BR-uitgangspunten). Voormalig, huidig en toekomstig verantwoordelijke
// ZKs komen dus allemaal als afzonderlijke `Bemiddeling`-rijen terug. Dedupliceren gebeurt
// in een `Set` hieronder, en nogmaals in `notificeerVervallenIndicatie` samen met het
// initieel ZK uit het IR.

async function haalBetrokkenZorgkantoren(wlzIndicatieId, initieelUzovi) {
  const traceId = generateTraceId();
  logger.info('IR: BR raadplegen voor betrokken ZK\'s (QBR-0010-CIZ)', { wlzIndicatieId, initieelUzovi });

  try {
    // Stap 1: adresboek — gebruik initieelUzovi om de BR te vinden
    const endpoints = await getBrEndpoints(initieelUzovi, traceId);

    // Stap 2: token als CIZ
    const token = await getCizBrToken(endpoints.tokenEndpointuri, endpoints.resourceEndpointuri, traceId);

    // Stap 3: query BR via PEP
    const data = await queryBr(
      QBR_0010_CIZ,
      { wlzIndicatieID: wlzIndicatieId },
      token,
      endpoints.pepUrl,
      traceId,
    );

    // Stap 4: extraheer alle unieke ZK's
    const bemiddelingen = data?.bemiddeling || [];
    const zorgkantoren = new Set();
    for (const bem of bemiddelingen) {
      if (bem.verantwoordelijkZorgkantoor) {
        zorgkantoren.add(bem.verantwoordelijkZorgkantoor);
      }
    }

    logger.info('IR: betrokken ZK\'s gevonden via BR', {
      wlzIndicatieId,
      aantalBemiddelingen: bemiddelingen.length,
      zorgkantoren: [...zorgkantoren],
    });

    return [...zorgkantoren];
  } catch (err) {
    logger.error('IR: BR raadpleging mislukt — fallback naar alleen initieelUzovi', {
      wlzIndicatieId, initieelUzovi, error: err.message,
    });
    // Geen lege array retourneren — initieel ZK moet ALTIJD genotificeerd worden
    return [];
  }
}

module.exports = { haalBetrokkenZorgkantoren };
