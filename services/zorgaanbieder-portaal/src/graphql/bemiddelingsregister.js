// zorgaanbieder-portaal — GraphQL client voor Bemiddelingsregister
// Uitsluitend spec-conforme queries conform iStandaarden/iWlz-bemiddeling branch Bemiddelingsregister-1:
//   QBR-0001-ZA — specificatieById        — BRA0001 (eigen spec, basis)
//   QBR-0002-ZA — volledigDossierMetEinddatum — BRA0002+BRA0004+BRA0005 (afgesloten spec)
//   QBR-0003-ZA — volledigDossierZonderEinddatum — BRA0002+BRA0004+BRA0005 (doorlopende spec)
//   QBR-0009-ZAr — regiehouderById        — BRA0012 (eigen regiehouder)
//
// VERWIJDERD (niet conform specs, geen QBR-template):
//   actieveToewijzingen    — filterde alleen op instelling, geen bemiddelingspecificatieID
//   regiehoudersByInstelling — filterde alleen op instelling, geen regiehouderID
//   clientById             — geen QBR-template voor client root query
//
// pgbPercentage NIET opvragen — verboden voor ZA per autorisatiematrix.
'use strict';
const fetchClient  = require('../fetch-client');
const logger = require('../logger');
const { getTokenVoorAgb, SCOPE_BR } = require('../auth/nid');
const { downstreamTraceHeaders, generateTraceId, generateSpanId } = require('../tracing');
const { emitInspector } = require('../inspector');

const ADRESBOEK_URL = process.env.ADRESBOEK_URL || 'http://adresboek:4000';
const OMGEVING      = process.env.OMGEVING       || 'TST';

// ── Adresboek BR-endpoints lookup (gecached per bronhouderUzovi, TTL 5 min) ───
const _brEndpointCache = new Map();

async function getBrEndpoints(bronhouderUzovi, traceId = null) {
  if (_brEndpointCache.has(bronhouderUzovi)) return _brEndpointCache.get(bronhouderUzovi);

  const gegevensdienstId = `${bronhouderUzovi}_REGISTER_${OMGEVING}`;

  emitInspector({ traceId, component: 'za', fase: 'request', type: 'raadpleging', stap: 'adresboek_request',
    data: { gegevensdienstId, systeemrolcode: 'REGISTER' } });

  const resp = await fetchClient.get(
    `${ADRESBOEK_URL}/services/${encodeURIComponent(gegevensdienstId)}/endpoint/REGISTER`,
    {
      timeout: 5000,
      headers: downstreamTraceHeaders(traceId),
    },
  );
  const { authorizationEndpointuri, tokenEndpointuri, resourceEndpointuri } = resp.data;
  if (!authorizationEndpointuri) throw new Error(`Geen authorizationEndpointuri in adresboek voor ${gegevensdienstId}`);
  if (!tokenEndpointuri)        throw new Error(`Geen tokenEndpointuri in adresboek voor ${gegevensdienstId}`);
  if (!resourceEndpointuri)     throw new Error(`Geen resourceEndpointuri in adresboek voor ${gegevensdienstId}`);

  const endpoints = { pepUrl: authorizationEndpointuri, tokenEndpointuri, resourceEndpointuri };

  emitInspector({ traceId, component: 'za', fase: 'response', type: 'raadpleging', stap: 'adresboek_response',
    data: { gegevensdienstId, authorizationEndpointuri, tokenEndpointuri, resourceEndpointuri } });

  _brEndpointCache.set(bronhouderUzovi, endpoints);
  setTimeout(() => _brEndpointCache.delete(bronhouderUzovi), 5 * 60 * 1000).unref();
  return endpoints;
}

// ── Token helper met inspector emit ──────────────────────────────────────────
// Scope wordt hier als constante bepaald (SCOPE_BR) omdat DEZE client per definitie
// het Bemiddelingsregister aanroept — niet afgeleid uit de URL (ITEM-0093).
async function getTokenMetEmit(agbCode, tokenEndpointuri, resourceEndpointuri, traceId) {
  const scope       = SCOPE_BR;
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

// ═══════════════════════════════════════════════════════════════════════════════
// QBR-0001-ZA — BRA0001: ZA leest eigen bemiddelingspecificatie (basis)
//
// Verplichte input conform spec:
//   - bemiddelingspecificatieID  (UUID)
//   - instelling                 (eigen AGB-code)
// ═══════════════════════════════════════════════════════════════════════════════
async function specificatieById(specID, agbCode, bronhouderUzovi, traceId = null) {
  const { pepUrl, tokenEndpointuri, resourceEndpointuri } = await getBrEndpoints(bronhouderUzovi, traceId);
  const token = await getTokenMetEmit(agbCode, tokenEndpointuri, resourceEndpointuri, traceId);
  const d = await gql(
    `query Bemiddelingspecificatie(
      $bemiddelingspecificatieID: UUID!
      $instelling: String!
    ) {
      bemiddelingspecificatie(
        where: {
          bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }
          instelling: { eq: $instelling }
        }
      ) {
        bemiddelingspecificatieID
        leveringsvorm
        zzpCode
        toewijzingIngangsdatum
        toewijzingEinddatum
        instelling
        uitvoerendZorgkantoor
        vaststellingMoment
        percentage
        opname
        redenIntrekking
        etmalen
        instellingBestemming
        soortToewijzing
        bemiddeling {
          bemiddelingID
          wlzIndicatieID
          verantwoordelijkZorgkantoor
          verantwoordelijkheidIngangsdatum
          verantwoordelijkheidEinddatum
          client {
            bsn
            clientID
            taal
            communicatievorm
            huisarts
            leefeenheid
          }
        }
      }
    }`,
    { bemiddelingspecificatieID: specID, instelling: agbCode },
    token, pepUrl, traceId,
  );
  return d.bemiddelingspecificatie?.[0] || null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// QBR-0002-ZA — BRA0002+BRA0004+BRA0005: volledig dossier (afgesloten spec)
// ═══════════════════════════════════════════════════════════════════════════════
async function volledigDossierMetEinddatum(
  specID, agbCode,
  toewijzingIngangsdatum, vaststellingMoment, dagVaststellingMoment,
  toewijzingEinddatum, bronhouderUzovi, traceId = null,
) {
  const { pepUrl, tokenEndpointuri, resourceEndpointuri } = await getBrEndpoints(bronhouderUzovi, traceId);
  const token = await getTokenMetEmit(agbCode, tokenEndpointuri, resourceEndpointuri, traceId);
  const d = await gql(
    `query Bemiddelingspecificatie(
      $bemiddelingspecificatieID: UUID!
      $instelling: String!
      $toewijzingIngangsdatum: Date!
      $vaststellingMoment: DateTime!
      $dagVaststellingMoment: Date!
      $toewijzingEinddatum: Date!
    ) {
      bemiddelingspecificatie(
        where: {
          bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }
          instelling: { eq: $instelling }
          toewijzingIngangsdatum: { eq: $toewijzingIngangsdatum }
          vaststellingMoment: { eq: $vaststellingMoment }
          toewijzingEinddatum: { eq: $toewijzingEinddatum }
        }
      ) {
        bemiddelingspecificatieID
        leveringsvorm
        zzpCode
        toewijzingIngangsdatum
        toewijzingEinddatum
        instelling
        uitvoerendZorgkantoor
        vaststellingMoment
        percentage
        opname
        redenIntrekking
        etmalen
        instellingBestemming
        soortToewijzing
        bemiddeling {
          bemiddelingID
          wlzIndicatieID
          verantwoordelijkZorgkantoor
          verantwoordelijkheidIngangsdatum
          verantwoordelijkheidEinddatum
          client {
            bsn
            contactpersoon(
              where: {
                and: [
                  {
                    or: [
                      { einddatum: { eq: null } }
                      { einddatum: { gte: $toewijzingIngangsdatum } }
                      { einddatum: { gte: $dagVaststellingMoment } }
                    ]
                  }
                  { ingangsdatum: { ngt: $toewijzingEinddatum } }
                ]
              }
            ) {
              contactpersoonID
              relatienummer
              volgorde
              soortRelatie
              rol
              relatie
              geslachtsnaam
              voorvoegselGeslachtsnaam
              partnernaam
              voorvoegselPartnernaam
              voornamen
              voorletters
              roepnaam
              naamgebruik
              geslacht
              geboortedatum
              geboortedatumgebruik
              ingangsdatum
              einddatum
              contactgegevens(
                where: {
                  and: [
                    {
                      or: [
                        { einddatum: { eq: null } }
                        { einddatum: { gte: $toewijzingIngangsdatum } }
                        { einddatum: { gte: $dagVaststellingMoment } }
                      ]
                    }
                    { ingangsdatum: { ngt: $toewijzingEinddatum } }
                  ]
                }
              ) {
                contactpersoonContactgegevensID
                adressoort
                straatnaam
                huisnummer
                huisletter
                huisnummertoevoeging
                postcode
                plaatsnaam
                land
                aanduidingWoonadres
                emailadres
                telefoonnummer01
                landnummer01
                telefoonnummer02
                landnummer02
                ingangsdatum
                einddatum
              }
            }
            leefeenheid
            huisarts
            communicatievorm
            taal
            contactgegevens(
              where: {
                and: [
                  {
                    or: [
                      { einddatum: { eq: null } }
                      { einddatum: { gte: $toewijzingIngangsdatum } }
                      { einddatum: { gte: $dagVaststellingMoment } }
                    ]
                  }
                  { ingangsdatum: { ngt: $toewijzingEinddatum } }
                ]
              }
            ) {
              clientContactgegevensID
              adressoort
              straatnaam
              huisnummer
              huisletter
              huisnummertoevoeging
              postcode
              plaatsnaam
              land
              aanduidingWoonadres
              emailadres
              telefoonnummer01
              landnummer01
              telefoonnummer02
              landnummer02
              ingangsdatum
              einddatum
            }
            clientID
          }
          bemiddelingspecificatie(
            where: {
              and: [
                {
                  or: [
                    { toewijzingEinddatum: { eq: null } }
                    { toewijzingEinddatum: { gte: $toewijzingIngangsdatum } }
                    { toewijzingEinddatum: { gte: $dagVaststellingMoment } }
                  ]
                }
                { toewijzingIngangsdatum: { ngt: $toewijzingEinddatum } }
              ]
            }
          ) {
            bemiddelingspecificatieID
            leveringsvorm
            zzpCode
            toewijzingIngangsdatum
            toewijzingEinddatum
            instelling
            uitvoerendZorgkantoor
            vaststellingMoment
            percentage
            opname
            redenIntrekking
            etmalen
            instellingBestemming
            soortToewijzing
          }
          regiehouder(
            where: {
              and: [
                {
                  or: [
                    { einddatum: { eq: null } }
                    { einddatum: { gte: $toewijzingIngangsdatum } }
                    { einddatum: { gte: $dagVaststellingMoment } }
                  ]
                }
                { ingangsdatum: { ngt: $toewijzingEinddatum } }
              ]
            }
          ) {
            regiehouderID
            instelling
            ingangsdatum
            einddatum
            regierol
          }
        }
      }
    }`,
    {
      bemiddelingspecificatieID: specID,
      instelling:                agbCode,
      toewijzingIngangsdatum,
      vaststellingMoment,
      dagVaststellingMoment,
      toewijzingEinddatum,
    },
    token, pepUrl, traceId,
  );
  return d.bemiddelingspecificatie?.[0] || null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// QBR-0003-ZA — BRA0002+BRA0004+BRA0005: volledig dossier (doorlopende spec)
// ═══════════════════════════════════════════════════════════════════════════════
async function volledigDossierZonderEinddatum(
  specID, agbCode,
  toewijzingIngangsdatum, vaststellingMoment, dagVaststellingMoment,
  bronhouderUzovi, traceId = null,
) {
  const { pepUrl, tokenEndpointuri, resourceEndpointuri } = await getBrEndpoints(bronhouderUzovi, traceId);
  const token = await getTokenMetEmit(agbCode, tokenEndpointuri, resourceEndpointuri, traceId);
  const d = await gql(
    `query Bemiddelingspecificatie(
      $bemiddelingspecificatieID: UUID!
      $instelling: String!
      $toewijzingIngangsdatum: Date!
      $vaststellingMoment: DateTime!
      $dagVaststellingMoment: Date!
    ) {
      bemiddelingspecificatie(
        where: {
          bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }
          instelling: { eq: $instelling }
          toewijzingIngangsdatum: { eq: $toewijzingIngangsdatum }
          vaststellingMoment: { eq: $vaststellingMoment }
          toewijzingEinddatum: { eq: null }
        }
      ) {
        bemiddelingspecificatieID
        leveringsvorm
        zzpCode
        toewijzingIngangsdatum
        toewijzingEinddatum
        instelling
        uitvoerendZorgkantoor
        vaststellingMoment
        percentage
        opname
        redenIntrekking
        etmalen
        instellingBestemming
        soortToewijzing
        bemiddeling {
          bemiddelingID
          wlzIndicatieID
          verantwoordelijkZorgkantoor
          verantwoordelijkheidIngangsdatum
          verantwoordelijkheidEinddatum
          client {
            bsn
            contactpersoon(
              where: {
                and: [
                  {
                    or: [
                      { einddatum: { eq: null } }
                      { einddatum: { gte: $toewijzingIngangsdatum } }
                      { einddatum: { gte: $dagVaststellingMoment } }
                    ]
                  }
                ]
              }
            ) {
              contactpersoonID
              relatienummer
              volgorde
              soortRelatie
              rol
              relatie
              geslachtsnaam
              voorvoegselGeslachtsnaam
              partnernaam
              voorvoegselPartnernaam
              voornamen
              voorletters
              roepnaam
              naamgebruik
              geslacht
              geboortedatum
              geboortedatumgebruik
              ingangsdatum
              einddatum
              contactgegevens(
                where: {
                  and: [
                    {
                      or: [
                        { einddatum: { eq: null } }
                        { einddatum: { gte: $toewijzingIngangsdatum } }
                        { einddatum: { gte: $dagVaststellingMoment } }
                      ]
                    }
                  ]
                }
              ) {
                contactpersoonContactgegevensID
                adressoort
                straatnaam
                huisnummer
                huisletter
                huisnummertoevoeging
                postcode
                plaatsnaam
                land
                aanduidingWoonadres
                emailadres
                telefoonnummer01
                landnummer01
                telefoonnummer02
                landnummer02
                ingangsdatum
                einddatum
              }
            }
            leefeenheid
            huisarts
            communicatievorm
            taal
            contactgegevens(
              where: {
                and: [
                  {
                    or: [
                      { einddatum: { eq: null } }
                      { einddatum: { gte: $toewijzingIngangsdatum } }
                      { einddatum: { gte: $dagVaststellingMoment } }
                    ]
                  }
                ]
              }
            ) {
              clientContactgegevensID
              adressoort
              straatnaam
              huisnummer
              huisletter
              huisnummertoevoeging
              postcode
              plaatsnaam
              land
              aanduidingWoonadres
              emailadres
              telefoonnummer01
              landnummer01
              telefoonnummer02
              landnummer02
              ingangsdatum
              einddatum
            }
            clientID
          }
          bemiddelingspecificatie(
            where: {
              and: [
                {
                  or: [
                    { toewijzingEinddatum: { eq: null } }
                    { toewijzingEinddatum: { gte: $toewijzingIngangsdatum } }
                    { toewijzingEinddatum: { gte: $dagVaststellingMoment } }
                  ]
                }
              ]
            }
          ) {
            bemiddelingspecificatieID
            leveringsvorm
            zzpCode
            toewijzingIngangsdatum
            toewijzingEinddatum
            instelling
            uitvoerendZorgkantoor
            vaststellingMoment
            percentage
            opname
            redenIntrekking
            etmalen
            instellingBestemming
            soortToewijzing
          }
          regiehouder(
            where: {
              and: [
                {
                  or: [
                    { einddatum: { eq: null } }
                    { einddatum: { gte: $toewijzingIngangsdatum } }
                    { einddatum: { gte: $dagVaststellingMoment } }
                  ]
                }
              ]
            }
          ) {
            regiehouderID
            instelling
            ingangsdatum
            einddatum
            regierol
          }
        }
      }
    }`,
    {
      bemiddelingspecificatieID: specID,
      instelling:                agbCode,
      toewijzingIngangsdatum,
      vaststellingMoment,
      dagVaststellingMoment,
    },
    token, pepUrl, traceId,
  );
  return d.bemiddelingspecificatie?.[0] || null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// QBR-0009-ZAr — BRA0012: ZA leest eigen regiehouder
//
// Verplichte input conform spec:
//   - regiehouderID  (UUID)
//   - instelling     (eigen AGB-code)
//
// Geselecteerde velden: de vijf Regiehouder-scalars die BRA0012 voor de ZA
// dekt (zie iwlz-specs/bemiddelingsregister-1/raadplegen/autorisatiematrix.md,
// Regiehouder-rijen). Het bemiddeling+client-subtree dat de QBR-0009-ZAr-
// template bij iStandaarden óók opneemt, valt niet onder BRA0012: Bemiddeling
// en Client zijn voor de ZA uitsluitend R via BRA0001/BRA0002, die als
// required_filter_keys `where.bemiddelingspecificatieID.eq` plus datumfilters
// eisen — filters die op een regiehouder-root-query niet zinvol zijn. De
// PDP weigert daarom dat subtree (HTTP 403). De autorisatiematrix wint van de
// query-template (bron-hiërarchie niveau 2 > niveau 4); de bemiddelingID die
// de cache nodig heeft komt uit de notificatie-payload (parsed.bemiddelingID),
// en de client/bemiddeling-cache wordt al gevuld via de bemiddeling-
// specificatie-flow (QBR-0001/0002-ZA). Zie ITEM-0062.
// ═══════════════════════════════════════════════════════════════════════════════
async function regiehouderById(regiehouderID, agbCode, bronhouderUzovi, traceId = null) {
  const { pepUrl, tokenEndpointuri, resourceEndpointuri } = await getBrEndpoints(bronhouderUzovi, traceId);
  const token = await getTokenMetEmit(agbCode, tokenEndpointuri, resourceEndpointuri, traceId);
  const d = await gql(
    `query Regiehouder(
      $regiehouderID: UUID!
      $instelling: String!
    ) {
      regiehouder(
        where: {
          regiehouderID: { eq: $regiehouderID }
          instelling: { eq: $instelling }
        }
      ) {
        regiehouderID
        instelling
        ingangsdatum
        einddatum
        regierol
      }
    }`,
    { regiehouderID, instelling: agbCode },
    token, pepUrl, traceId,
  );
  return d.regiehouder?.[0] || null;
}

module.exports = {
  specificatieById,
  volledigDossierMetEinddatum,
  volledigDossierZonderEinddatum,
  regiehouderById,
};
