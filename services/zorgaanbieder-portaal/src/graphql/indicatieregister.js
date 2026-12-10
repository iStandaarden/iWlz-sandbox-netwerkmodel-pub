// zorgaanbieder-portaal — GraphQL client voor Indicatieregister (CIZ)
// Afnemer-aanroepen: altijd via PEP conform iWlz-netwerkmodel.
// De ZA is AFNEMER van het IR — CIZ is bronhouder.
//
// Adresboek lookup: CIZ_REGISTER_{OMGEVING} (CIZ is altijd bronhouder IR)
// Token: getTokenVoorAgb(agbCode, tokenEndpointuri, resourceEndpointuri)
// Audience = resourceEndpointuri conform RFC0014 §4.1.3
'use strict';
const fetchClient  = require('../fetch-client');
const logger = require('../logger');
const { getTokenVoorAgb, SCOPE_IR } = require('../auth/nid');
const { downstreamTraceHeaders, generateTraceId, generateSpanId } = require('../tracing');
const { emitInspector } = require('../inspector');

const ADRESBOEK_URL = process.env.ADRESBOEK_URL || 'http://adresboek:4000';
const OMGEVING      = process.env.OMGEVING       || 'TST';

// ── Adresboek lookup voor IR endpoints (geen cache — altijd raadplegen conform RFC0003) ──
//
// CIZ is altijd bronhouder IR — gegevensdienstId is dus altijd CIZ_REGISTER_{OMGEVING}.
// Retourneert: { pepUrl, tokenEndpointuri, resourceEndpointuri }
async function getIrEndpoints(traceId = null) {
  const gegevensdienstId = `CIZ_REGISTER_${OMGEVING}`;

  emitInspector({ traceId, component: 'za', fase: 'request', type: 'raadpleging', stap: 'adresboek_request',
    data: { gegevensdienstId, systeemrolcode: 'REGISTER' } });

  const resp = await fetchClient.get(
    `${ADRESBOEK_URL}/services/${encodeURIComponent(gegevensdienstId)}/endpoint/REGISTER`,
    {
      timeout: 5000,
      headers: traceId ? { ...downstreamTraceHeaders(traceId) } : {},
    },
  );
  const { authorizationEndpointuri, tokenEndpointuri, resourceEndpointuri } = resp.data;
  if (!authorizationEndpointuri) throw new Error(`Geen authorizationEndpointuri in adresboek voor ${gegevensdienstId}`);
  if (!tokenEndpointuri)        throw new Error(`Geen tokenEndpointuri in adresboek voor ${gegevensdienstId}`);
  if (!resourceEndpointuri)     throw new Error(`Geen resourceEndpointuri in adresboek voor ${gegevensdienstId}`);

  emitInspector({ traceId, component: 'za', fase: 'response', type: 'raadpleging', stap: 'adresboek_response',
    data: { gegevensdienstId, authorizationEndpointuri, tokenEndpointuri, resourceEndpointuri } });

  return { pepUrl: authorizationEndpointuri, tokenEndpointuri, resourceEndpointuri };
}

// ── Token helper met inspector emit ──────────────────────────────────────────
// Scope wordt hier als constante bepaald (SCOPE_IR) omdat DEZE client per definitie
// het Indicatieregister aanroept — niet afgeleid uit de URL (ITEM-0093).
async function getTokenMetEmit(agbCode, tokenEndpointuri, resourceEndpointuri, traceId) {
  const scope       = SCOPE_IR;
  const requestBody = {
    grant_type:   'client_credentials',
    scope,
    audience:     resourceEndpointuri,
    access_token: { sub: `agbcode:${agbCode}` },
  };
  const requestHeaders = {
    'Content-Type':     'application/json',
    'X-Client-Id':      'zorgaanbieder-portaal',
    'X-B3-TraceId':     traceId || '',
    'X-Inspector-Flow': 'raadpleging',
  };
  emitInspector({ traceId, component: 'za', fase: 'request', type: 'raadpleging', stap: 'token_request',
    data: { tokenEndpointuri, agbCode, audience: resourceEndpointuri, scope, request_body: requestBody, headers: requestHeaders } });

  const token = await getTokenVoorAgb(agbCode, tokenEndpointuri, resourceEndpointuri, scope, { traceId, flowType: 'raadpleging' });

  // Decodeer JWT payload voor inspectie (geen verificatie — dev inspector)
  let jwtPayload = null;
  try {
    const parts = token.split('.');
    if (parts.length === 3) jwtPayload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
  } catch {}

  emitInspector({ traceId, component: 'za', fase: 'response', type: 'raadpleging', stap: 'token_ontvangen',
    data: {
      tokenEndpointuri,
      agbCode,
      access_token: token,
      jwt_payload:  jwtPayload,
      expires_in:   jwtPayload?.exp ? jwtPayload.exp - Math.floor(Date.now() / 1000) : null,
    } });
  return token;
}

// ── Generieke GraphQL helper met inspector emits ──────────────────────────────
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
    data: { pepUrl, query, variables, headers } });
  try {
    const r = await fetchClient.post(pepUrl, { query, variables }, { headers, timeout: 10000 });
    if (r.data.errors) throw new Error(r.data.errors.map(e => e.message).join('; '));
    emitInspector({ traceId, component: 'za', fase: 'response', type: 'raadpleging', stap: 'query_response',
      data: {
        pepUrl,
        response_data: r.data.data,
        aantalResultaten: Object.values(r.data.data || {}).flatMap(v => Array.isArray(v) ? v : [v]).length,
        response_headers: r.headers,
      } });
    return r.data.data;
  } catch (err) {
    emitInspector({ traceId, component: 'za', fase: 'error', type: 'raadpleging', stap: 'query_fout',
      data: { pepUrl, error: err.message, response_data: err.response?.data, httpStatus: err.response?.status } });
    if (err.response?.data) {
      const d = err.response.data;
      const msg = d.detail || d.error_message || d.message || `HTTP ${err.response.status}`;
      throw new Error(msg);
    }
    throw err;
  }
}

// IRA0003 — volledige indicatie via PEP
// @param {string} wlzIndicatieID  - UUID van de indicatie
// @param {string} agbCode         - eigen AGB-code (voor token-aanvraag)
//
// Variabelenaam `wlzIndicatieID` conform QIR-0002-ZA (iwlz-specs/
// indicatieregister-2/graphql/queries/zorgaanbieder/QIR-0002-ZA.md r.43).
// Vroeger gebruikte deze module `wlzIndicatieId` (kleine d) — spec-inconform,
// waardoor het conformiteit-testkader op `wlzIndicatieID` niet matchte
// (ITEM-0093 AC-6 bevinding — meegenomen als spec-conformiteit-fix).
async function wlzIndicatie(wlzIndicatieID, agbCode, traceId = null) {
  const { pepUrl, tokenEndpointuri, resourceEndpointuri } = await getIrEndpoints(traceId);
  const token = await getTokenMetEmit(agbCode, tokenEndpointuri, resourceEndpointuri, traceId);
  const d = await gql(
    `query WlzIndicatie($wlzIndicatieID: UUID!) {
      wlzIndicatie(where: { wlzindicatieID: { eq: $wlzIndicatieID } }) {
        wlzindicatieID bsn besluitnummer soortWlzindicatie
        afgiftedatum ingangsdatum einddatum meerzorg vervaldatum commentaar
        initieelVerantwoordelijkZorgkantoor
        grondslag { grondslagID grondslag volgorde }
        geindiceerdZorgzwaartepakket {
          geindiceerdZorgzwaartepakketID zzpCode ingangsdatum einddatum
          voorkeurClient instellingVoorkeur financiering commentaar
        }
        stoornis {
          stoornisID grondslag diagnoseCodelijst diagnoseSubCodelijst
          ziektebeeldStoornis prognose commentaar
        }
        stoornisScore { stoornisScoreID stoornisVraag stoornisScore commentaar }
        beperking {
          beperkingID categorie duur commentaar
          beperkingScore { beperkingScoreID beperkingVraag beperkingScore commentaar }
        }
        wzd { wzdID wzdVerklaring ingangsdatum einddatum }
        client {
          clientID bsn
          geslachtsnaam voorvoegselGeslachtsnaam voornamen voorletters roepnaam
          partnernaam voorvoegselPartnernaam naamGebruik
          geslacht geboorteDatum geboortedatumGebruik
          burgerlijkeStaat geheimeClient
          leefeenheid agbcodeHuisarts communicatieVorm taal commentaar
          contactPersoon {
            contactPersoonID relatieNummer volgorde soortRelatie rol relatie
            geslachtsnaam voorvoegselGeslachtsnaam
            partnernaam voorvoegselPartnernaam
            voornamen voorletters roepnaam naamGebruik
            geslacht geboorteDatum geboortedatumGebruik
            ingangsdatum einddatum
            contactGegevens {
              contactGegevensID
              adres { adresID adresSoort straatnaam huisnummer huisletter huisnummerToevoeging postcode plaatsnaam landCode aanduidingWoonadres ingangsdatum einddatum }
              telefoon { telefoonID telefoonnummer landnummer ingangsdatum einddatum }
              email    { emailID emailadres ingangsdatum einddatum }
            }
          }
          contactGegevens {
            contactGegevensID
            adres { adresID adresSoort straatnaam huisnummer huisletter huisnummerToevoeging postcode plaatsnaam landCode aanduidingWoonadres ingangsdatum einddatum }
            telefoon { telefoonID telefoonnummer landnummer ingangsdatum einddatum }
            email    { emailID emailadres ingangsdatum einddatum }
          }
        }
      }
    }`,
    { wlzIndicatieID },
    token,
    pepUrl,
    traceId,
  );
  return d.wlzIndicatie?.[0] || null;
}

module.exports = { wlzIndicatie, wlzIndicatieById: wlzIndicatie };
