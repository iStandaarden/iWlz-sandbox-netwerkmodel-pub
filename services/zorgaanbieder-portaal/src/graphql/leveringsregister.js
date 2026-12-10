// zorgaanbieder-portaal — GraphQL client voor Leveringsregister
// Spec-conforme queries conform iStandaarden/iWlz-levering branch Leveringsregister-1:
//   QLR-0001-ZA — leveringBySpec         — LRA0005 (leveringsstatus per bemiddelingspecificatieID)
//   QLR-0002-ZA — verzoekAanbiederById   — LRA0006 (verzoek waar aanbieder in voorkomt)
//
// CROSS-PARTIJ: alle calls gaan via PEP + token. Nooit lokale DB van andere partij.
'use strict';
const fetchClient  = require('../fetch-client');
const logger = require('../logger');
const { getTokenVoorAgb, SCOPE_LR } = require('../auth/nid');
const { downstreamTraceHeaders, generateTraceId, generateSpanId } = require('../tracing');
const { emitInspector } = require('../inspector');

const ADRESBOEK_URL = process.env.ADRESBOEK_URL || 'http://adresboek:4000';
const OMGEVING      = process.env.OMGEVING       || 'TST';

// ── Adresboek LR-endpoints lookup (per bronhouder AGB, TTL 5 min) ────────────
const _lrEndpointCache = new Map();

async function getLrEndpoints(bronhouderAgb, traceId = null) {
  if (_lrEndpointCache.has(bronhouderAgb)) return _lrEndpointCache.get(bronhouderAgb);

  // Leveringsregister bronhouder = aanbieder (AGB), niet zorgkantoor (UZOVI)
  // Adresboek spec: gegevensdienstId = [OrganisatieID]_[Functionaliteit]_[Omgeving]
  // ZA is bronhouder LR → OrganisatieID = AGB, Functionaliteit = REGISTER
  // Systeemrolcode = REGISTER (conform adresboek spec tabel)
  const gegevensdienstId = `${bronhouderAgb}_REGISTER_${OMGEVING}`;

  emitInspector({ traceId, component: 'za', fase: 'request', type: 'raadpleging', stap: 'adresboek_request',
    data: { gegevensdienstId, systeemrolcode: 'REGISTER', register: 'LR' } });

  const resp = await fetchClient.get(
    `${ADRESBOEK_URL}/services/${encodeURIComponent(gegevensdienstId)}/endpoint/REGISTER`,
    { timeout: 5000, headers: downstreamTraceHeaders(traceId) },
  );
  const { authorizationEndpointuri, tokenEndpointuri, resourceEndpointuri } = resp.data;
  if (!authorizationEndpointuri) throw new Error(`Geen authorizationEndpointuri in adresboek voor ${gegevensdienstId}`);
  if (!tokenEndpointuri)        throw new Error(`Geen tokenEndpointuri in adresboek voor ${gegevensdienstId}`);
  if (!resourceEndpointuri)     throw new Error(`Geen resourceEndpointuri in adresboek voor ${gegevensdienstId}`);

  const endpoints = { pepUrl: authorizationEndpointuri, tokenEndpointuri, resourceEndpointuri };

  emitInspector({ traceId, component: 'za', fase: 'response', type: 'raadpleging', stap: 'adresboek_response',
    data: { gegevensdienstId, register: 'LR', ...endpoints } });

  _lrEndpointCache.set(bronhouderAgb, endpoints);
  setTimeout(() => _lrEndpointCache.delete(bronhouderAgb), 5 * 60 * 1000).unref();
  return endpoints;
}

// ── Token helper ─────────────────────────────────────────────────────────────
// Scope wordt hier als constante bepaald (SCOPE_LR) omdat DEZE client per definitie
// het Leveringsregister aanroept — niet afgeleid uit de URL (ITEM-0093).
async function getTokenMetEmit(agbCode, tokenEndpointuri, resourceEndpointuri, traceId) {
  const scope = SCOPE_LR;
  emitInspector({ traceId, component: 'za', fase: 'request', type: 'raadpleging', stap: 'token_request',
    data: { tokenEndpointuri, agbCode, audience: resourceEndpointuri, scope, register: 'LR' } });

  const token = await getTokenVoorAgb(agbCode, tokenEndpointuri, resourceEndpointuri, scope, { traceId, flowType: 'raadpleging' });

  emitInspector({ traceId, component: 'za', fase: 'response', type: 'raadpleging', stap: 'token_response',
    data: { agbCode, register: 'LR' } });

  return token;
}

// ── GQL helper ───────────────────────────────────────────────────────────────
async function gql(query, variables, token, pepUrl, traceId = null) {
  const traceIdHdr = traceId || generateTraceId();
  const spanId     = generateSpanId();
  const headers = {
    Authorization:  `Bearer ${token}`,
    'Content-Type': 'application/json',
    'X-B3-TraceId': traceIdHdr,
    'X-B3-SpanId':  spanId,
    'X-B3-Sampled': '1',
  };
  emitInspector({ traceId, component: 'za', fase: 'request', type: 'raadpleging', stap: 'query_request',
    data: { pepUrl, query, variables, headers, register: 'LR' } });
  try {
    const r = await fetchClient.post(pepUrl, { query, variables }, { headers, timeout: 10000 });
    if (r.data.errors) throw new Error(r.data.errors.map(e => e.message).join('; '));
    emitInspector({ traceId, component: 'za', fase: 'response', type: 'raadpleging', stap: 'query_response',
      data: { pepUrl, register: 'LR', response_data: r.data.data,
        aantalResultaten: Object.values(r.data.data || {}).flatMap(v => Array.isArray(v) ? v : [v]).length } });
    return r.data.data;
  } catch (err) {
    emitInspector({ traceId, component: 'za', fase: 'error', type: 'raadpleging', stap: 'query_fout',
      data: { pepUrl, register: 'LR', error: err.message, httpStatus: err.response?.status } });
    if (err.response?.data) {
      const d = err.response.data;
      throw new Error(d.detail || d.error_message || d.message || `HTTP ${err.response.status}`);
    }
    throw err;
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
// QLR-0001-ZA — LRA0005: Leveringsstatus per bemiddelingspecificatie
//
// Verplichte input: bemiddelingspecificatieID (UUID)
// Retourneert: levering → leveringperiodes (+ behandelingperiodes),
//              uitstelperiodes, afstel
// ═══════════════════════════════════════════════════════════════════════════════
async function leveringBySpec(specId, agbCode, bronhouderAgb, traceId = null) {
  const { pepUrl, tokenEndpointuri, resourceEndpointuri } = await getLrEndpoints(bronhouderAgb, traceId);
  const token = await getTokenMetEmit(agbCode, tokenEndpointuri, resourceEndpointuri, traceId);
  const d = await gql(
    `query Levering($bemiddelingspecificatieID: UUID!) {
      levering(where: { bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID } }) {
        leveringID
        bemiddelingspecificatieID
        client { clientID bsn }
        leveringperiodes {
          leveringperiodeID ingangsdatum vaststellingMoment sleuteldatum
          einddatum beeindigingReden aanbiederBestemming
          behandelingperiodes { behandelingperiodeID ingangsdatum einddatum }
        }
        uitstelperiodes {
          uitstelperiodeID ingangsdatum vaststellingMoment reden
          leveringsstatus leveringsstatusClassificatie einddatum
        }
        afstel {
          afstelID afsteldatum vaststellingMoment reden aanbiederBestemming
        }
      }
    }`,
    { bemiddelingspecificatieID: specId },
    token, pepUrl, traceId,
  );
  return d.levering?.[0] || null;
}


// ═══════════════════════════════════════════════════════════════════════════════
// QLR-0002-ZA — LRA0006: Verzoek waar deze aanbieder in voorkomt
//
// Verplichte input: verzoekAanbiederID (UUID) + aanbieder (AGB)
// Retourneert: verzoekAanbieder → verzoek (alle velden) → verzoekAanbieders
//              → levering → client
// ═══════════════════════════════════════════════════════════════════════════════
async function verzoekAanbiederById(vaId, agbCode, bronhouderAgb, traceId = null) {
  const { pepUrl, tokenEndpointuri, resourceEndpointuri } = await getLrEndpoints(bronhouderAgb, traceId);
  const token = await getTokenMetEmit(agbCode, tokenEndpointuri, resourceEndpointuri, traceId);
  const d = await gql(
    `query VerzoekAanbieder($verzoekAanbiederID: UUID!, $aanbieder: String!) {
      verzoekAanbieder(where: {
        verzoekAanbiederID: { eq: $verzoekAanbiederID }
        aanbieder: { eq: $aanbieder }
      }) {
        verzoekAanbiederID aanbieder toewijzingIngangsdatum toewijzingEinddatum
        toewijzingPercentage opname regiehouder
        verzoek {
          verzoekID verzoekdatum product toewijzingSoort leveringsvorm
          volume eenheid frequentie doelmatig toeslagreden verantwoord
          verzoekAanbieders {
            verzoekAanbiederID aanbieder toewijzingIngangsdatum toewijzingEinddatum
            toewijzingPercentage opname regiehouder
          }
          levering { leveringID client { clientID bsn } }
        }
      }
    }`,
    { verzoekAanbiederID: vaId, aanbieder: agbCode },
    token, pepUrl, traceId,
  );
  return d.verzoekAanbieder?.[0] || null;
}


module.exports = { leveringBySpec, verzoekAanbiederById };
