'use strict';
/**
 * notifications/service.js — Notificaties vanuit Bemiddelingsregister
 *
 * Conform RFC0008 + netwerkpunt.graphql v1.1 + RFC0014 §4.1.3:
 *   1. Adresboek lookup → tokenEndpointuri + authorizationEndpointuri + resourceEndpointuri
 *   2. Token aanvragen met audience = resourceEndpointuri (RFC0014 §4.1.3)
 *   3. GraphQL mutation zendNotificatie → authorizationEndpointuri (= PEP /notificatie)
 *   4. PEP bepaalt targetUrl via JWT aud-claim — geen tweede adresboek-aanroep
 *
 * BR stuurt NOOIT rechtstreeks naar het portaal. PEP doet de routing.
 */

const fetchClient  = require('../fetch-client');
const logger = require('../logger');
const db     = require('../db/queries');
const { generateTraceId, generateSpanId, downstreamTraceHeaders } = require('../tracing');
const { emitInspector } = require('../inspector');

const ADRESBOEK_URL = process.env.ADRESBOEK_URL || 'http://adresboek:4000';
const BR_CLIENT_ID  = process.env.BR_CLIENT_ID  || 'bemiddelingsregister';
const OMGEVING      = process.env.NODE_ENV === 'production' ? 'PRD' : 'TST';

// GraphQL mutation conform netwerkpunt.graphql + afsprakenstelsel §3.6.1
// Losse variabelen conform het spec-voorbeeld — GEEN $input wrapper.
// Reden: afsprakenstelsel §3.6.2 schrijft voor dat variables een flat object zijn
// ({ ontvangerID, afzenderID, ... }) zodat de PEP routing-velden kan kopiëren
// en de resource server altijd via variables.ontvangerID kan filteren.
const ZEND_NOTIFICATIE_MUTATION = `
  mutation ZendNotificatie(
    $timestamp: DateTime!
    $afzenderIDType: IDTypeEnum!
    $afzenderID: String!
    $ontvangerIDType: IDTypeEnum!
    $ontvangerID: String!
    $eventType: String!
    $subjectList: [SubjectEntityInput!]!
  ) {
    zendNotificatie(notificatieInput: {
      timestamp:      $timestamp
      afzenderIDType: $afzenderIDType
      afzenderID:     $afzenderID
      ontvangerIDType: $ontvangerIDType
      ontvangerID:    $ontvangerID
      eventType:      $eventType
      subjectList:    $subjectList
    }) {
      notificatieID
    }
  }
`;

// ============================================================
// Stap 1: Adresboek lookup
// Gebruikt /endpoint/NOTIFICATIE_BEMIDDELING — geeft alle drie de endpoints terug:
//   tokenEndpointuri        → waar token aangevraagd wordt
//   authorizationEndpointuri → PEP /notificatie endpoint
//   resourceEndpointuri     → audience voor het token (RFC0014 §4.1.3)
//
// BR is altijd afzender met UZOVI → systeemrolcode NOTIFICATIE_BEMIDDELING voor alle ontvangers.
// ============================================================
async function getNotificatieService(ontvangerCode, traceId) {
  const gegevensdienstId = `${ontvangerCode}_NOTIFICATIE_${OMGEVING}`;
  try {
    emitInspector({
      traceId,
      component: 'br',
      fase:      'request',
      type:      'notificatie_br',
      stap:      'adresboek_request',
      data: {
        gegevensdienstId,
        systeemrolcode:  'NOTIFICATIE_BEMIDDELING',
        adresboekUrl:    `${ADRESBOEK_URL}/services/${encodeURIComponent(gegevensdienstId)}/endpoint/NOTIFICATIE_BEMIDDELING`,
        request_headers: downstreamTraceHeaders(traceId),
      },
    });
    const r = await fetchClient.get(
      `${ADRESBOEK_URL}/services/${encodeURIComponent(gegevensdienstId)}/endpoint/NOTIFICATIE_BEMIDDELING`,
      {
        timeout: 3000,
        headers: { ...downstreamTraceHeaders(traceId) },
      }
    );
    const { authorizationEndpointuri, tokenEndpointuri, resourceEndpointuri } = r.data;
    if (!tokenEndpointuri || !authorizationEndpointuri || !resourceEndpointuri) {
      logger.warn('Adresboek: ontbrekende endpoints', { gegevensdienstId });
      return null;
    }
    emitInspector({
      traceId,
      component: 'br',
      fase:      'response',
      type:      'notificatie_br',
      stap:      'adresboek_response',
      data: {
        gegevensdienstId,
        authorizationEndpointuri,
        tokenEndpointuri,
        resourceEndpointuri,
        response_body:   r.data,
        response_headers: r.headers,
      },
    });
    return { tokenEndpointuri, authorizationEndpointuri, resourceEndpointuri };
  } catch (err) {
    if (err.response?.status === 404) {
      logger.warn('Adresboek: dienst niet gevonden', { gegevensdienstId });
      return null;
    }
    logger.error('Adresboek niet bereikbaar', { error: err.message });
    return null;
  }
}

// ============================================================
// Stap 2: Token aanvragen bij tokenEndpointuri (uit adresboek)
//
// Token wordt aangevraagd NAMENS het verantwoordelijk zorgkantoor
// (actor-request conform nID: access_token.sub = uzovi:{uzovi}).
// audience = resourceEndpointuri conform RFC0014 §4.1.3 —
//   PEP leest aud-claim uit JWT en gebruikt dat als targetUrl.
// Scope conform RFC0014:
//   ZK→ZA: organisaties/zorgaanbieder/notificaties/notificatie:create
//   ZK→ZK: organisaties/zorgkantoor/notificaties/notificatie:create
// De scope geeft de richting aan (TARGET), niet de afzender.
// ============================================================
async function getToken(tokenEndpointuri, afzenderUzovi, scope, audience, traceId, spanId) {
  // RFC0022a §3.1.2: X-B3-TraceId en X-B3-SpanId doorgeven zodat auth events
  // aan de juiste notificatie-trace gekoppeld worden in de inspector
  try {
    const params = new URLSearchParams({
      grant_type:   'client_credentials',
      client_id:    BR_CLIENT_ID,
      scope,
      access_token: JSON.stringify({ sub: `uzovi:${afzenderUzovi}` }),
    });
    if (audience) params.set('audience', audience);
    emitInspector({
      traceId,
      component: 'br',
      fase:      'request',
      type:      'notificatie_br',
      stap:      'token_request',
      data: {
        tokenEndpointuri,
        uzovi:           afzenderUzovi,
        audience,
        scope,
        request_headers: {
          'Content-Type':  'application/x-www-form-urlencoded',
          'X-B3-TraceId':  traceId || '',
          'X-B3-SpanId':   spanId  || '',
          'X-B3-Sampled':  '1',
        },
        request_body: {
          grant_type:   'client_credentials',
          client_id:    BR_CLIENT_ID,
          scope,
          audience,
        },
      },
    });
    const r = await fetchClient.post(
      tokenEndpointuri,
      params,
      {
        headers: {
          'Content-Type':  'application/x-www-form-urlencoded',
          'X-B3-TraceId':  traceId || '',
          'X-B3-SpanId':   spanId  || '',
          'X-B3-Sampled':  '1',
        },
        timeout: 5000,
      }
    );
    // Decodeer JWT payload voor inspector (base64 → JSON, geen verificatie)
    let jwtPayload = null;
    try {
      const parts = (r.data.access_token || '').split('.');
      if (parts.length === 3) jwtPayload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
    } catch (_) {}
    emitInspector({
      traceId,
      component: 'br',
      fase:      'response',
      type:      'notificatie_br',
      stap:      'token_ontvangen',
      data: {
        tokenEndpointuri,
        uzovi:       afzenderUzovi,
        expires_in:  r.data?.expires_in || null,
        access_token: r.data?.access_token || null,
        jwt_payload:  jwtPayload,
      },
    });
    return r.data.access_token;
  } catch (err) {
    logger.error('Token ophalen mislukt', { tokenEndpointuri, afzenderUzovi, error: err.message });
    return null;
  }
}

// ============================================================
// Stap 3: Notificatie versturen via PEP
// Body: GraphQL mutation zendNotificatie conform netwerkpunt.graphql
// ============================================================
async function verstuurNotificatie({
  ontvangerCode,
  ontvangerIDType,   // 'AGB' voor ZA (IDTypeEnum netwerkpunt.graphql), 'UZOVI' voor ZK
  afzenderID,        // UZOVI van het verantwoordelijk ZK
  eventType,
  subjectList,
  bronEntiteitId,
}) {
  const logId = await db.logNotificatie(
    eventType, bronEntiteitId, ontvangerCode, { subjectList }, null, 'PENDING'
  ).catch(err => {
    logger.warn('logNotificatie DB fout', { error: err.message });
    return null;
  });

  // RFC0022a §3.1.6: BR is originator — genereert TraceId + SpanId per notificatie.
  // Hetzelfde traceId wordt doorgegeven aan adresboek, auth-server én PEP zodat
  // alle inspector-events aan één notificatie-trace gekoppeld zijn.
  const traceId = generateTraceId();
  const spanId  = generateSpanId();

  // Stap 1: adresboek
  const svc = await getNotificatieService(ontvangerCode, traceId);
  if (!svc) {
    logger.warn('Notificatie overgeslagen: geen adresboek-entry', { ontvangerCode, eventType });
    if (logId) await db.updateNotificatieStatus(logId, null, 'FAILED').catch(err => logger.error('BR updateNotificatieStatus mislukt', { logId, error: err.message }));
    return;
  }

  // Stap 2: token — namens het verantwoordelijk zorgkantoor (uzovi)
  // Scope conform RFC0014: scope geeft TARGET aan, niet de afzender.
  //   ontvangerIDType AGB    (ZA) → zorgaanbieder-scope
  //   ontvangerIDType UZOVI   (ZK) → zorgkantoor-scope
  // audience = resourceEndpointuri → PEP gebruikt JWT aud als targetUrl (RFC0014 §4.1.3)
  const tokenScope = ontvangerIDType === 'AGB'
    ? 'organisaties/zorgaanbieder/notificaties/notificatie:create'
    : 'organisaties/zorgkantoor/notificaties/notificatie:create';
  const token = await getToken(svc.tokenEndpointuri, afzenderID, tokenScope, svc.resourceEndpointuri, traceId, generateSpanId());
  if (!token) {
    if (logId) await db.updateNotificatieStatus(logId, null, 'FAILED').catch(err => logger.error('BR updateNotificatieStatus mislukt', { logId, error: err.message }));
    return;
  }

  // Stap 3: GraphQL mutation naar PEP — conform afsprakenstelsel §3.6.1 + §3.6.2
  // RFC0022a §3.1.6: BR is originator — genereert nieuwe TraceId + SpanId per notificatie
  try {
    const requestBody = {
      query:     ZEND_NOTIFICATIE_MUTATION,
      variables: {
        timestamp:       new Date().toISOString(),
        afzenderIDType:  'UZOVI',
        afzenderID,
        ontvangerIDType,
        ontvangerID:     ontvangerCode,
        eventType,
        subjectList,
      },
    };
    const requestHeaders = {
      'Authorization': `Bearer ${token}`,
      'Content-Type':  'application/json',
      'X-B3-TraceId':  traceId,
      'X-B3-SpanId':   generateSpanId(),
    };
    emitInspector({
      traceId,
      component: 'br',
      fase:      'request',
      type:      'notificatie_br',
      stap:      'notificatie_verstuurd',
      data: {
        pepUrl:          svc.authorizationEndpointuri,
        ontvangerID:     ontvangerCode,
        ontvangerIDType,
        afzenderID,
        afzenderIDType:  'UZOVI',
        eventType,
        subjectList,
        request_headers: requestHeaders,
        request_body:    requestBody,
      },
    });
    const r = await fetchClient.post(
      svc.authorizationEndpointuri,
      requestBody,
      {
        headers: requestHeaders,
        timeout: 8000,
      }
    );

    const notificatieID = r.data?.data?.zendNotificatie?.notificatieID;
    emitInspector({
      traceId,
      component: 'br',
      fase:      'response',
      type:      'notificatie_br',
      stap:      'notificatie_response',
      data: {
        ontvangerID:      ontvangerCode,
        ontvangerIDType,
        eventType,
        notificatieID,
        httpStatus:       r.status,
        response_body:    r.data,
        response_headers: r.headers,
      },
    });
    if (logId) await db.updateNotificatieStatus(logId, r.status, 'ACKNOWLEDGED').catch(err => logger.error('BR updateNotificatieStatus mislukt', { logId, error: err.message }));
    logger.info('Notificatie verstuurd', {
      eventType, ontvangerCode, notificatieID, httpStatus: r.status,
    });
  } catch (err) {
    const status = err.response?.status || null;
    if (logId) await db.updateNotificatieStatus(logId, status, 'FAILED').catch(err => logger.error('BR updateNotificatieStatus mislukt', { logId, error: err.message }));
    logger.error('Notificatie versturen mislukt', {
      eventType, ontvangerCode, error: err.message, httpStatus: status,
    });
  }
}

// ============================================================
// BRB0015: Notificatie naar ZA na registratie bemiddelingspecificatie
// eventType: NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER
// subjectList.recordID: Bemiddelingspecificatie/{id}
// ============================================================
async function notificeerZorgaanbiederToewijzing(specificatie, bemiddeling) {
  const agbCode = specificatie.instelling;
  if (!agbCode) return;
  logger.info('BRB0015: notificatie ZA na toewijzing', {
    agbCode, bemiddelingspecificatieId: specificatie.bemiddelingspecificatie_id,
  });
  await verstuurNotificatie({
    ontvangerCode:   agbCode,
    ontvangerIDType: 'AGB',
    afzenderID:      bemiddeling.verantwoordelijk_zorgkantoor,
    eventType:       'NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
    bronEntiteitId:  specificatie.bemiddelingspecificatie_id,
    subjectList: [{
      subject:  `Bemiddeling/${bemiddeling.bemiddeling_id}`,
      recordID: `Bemiddelingspecificatie/${specificatie.bemiddelingspecificatie_id}`,
    }],
  });
}

// ============================================================
// BRB0058: Notificatie naar ZA na registratie regiehouder
// eventType: NIEUWE_REGIEHOUDER_ZORGAANBIEDER
// subjectList.recordID: Regiehouder/{id}
// ============================================================
async function notificeerZorgaanbiederRegiehouder(regiehouder, bemiddeling) {
  const agbCode = regiehouder.instelling;
  if (!agbCode) return;
  logger.info('BRB0058: notificatie ZA na regiehouder', { agbCode });
  await verstuurNotificatie({
    ontvangerCode:   agbCode,
    ontvangerIDType: 'AGB',
    afzenderID:      bemiddeling.verantwoordelijk_zorgkantoor,
    eventType:       'NIEUWE_REGIEHOUDER_ZORGAANBIEDER',
    bronEntiteitId:  regiehouder.regiehouder_id,
    subjectList: [{
      subject:  `Bemiddeling/${bemiddeling.bemiddeling_id}`,
      recordID: `Regiehouder/${regiehouder.regiehouder_id}`,
    }],
  });
}

// ============================================================
// Overdracht-notificaties naar (nieuw) verantwoordelijk ZK
// Drie events met identieke payload-vorm:
//   NIEUWE_OVERDRACHT_ZORGKANTOOR        (BRB0053)
//   GEWIJZIGDE_OVERDRACHT_ZORGKANTOOR    (VERPLICHT — afsprakenstelsel)
//   VERWIJDERDE_OVERDRACHT_ZORGKANTOOR   (VERPLICHT — afsprakenstelsel)
// afzender = huidig verantwoordelijk ZK (bemiddeling.verantwoordelijk_zorgkantoor)
// ontvanger = nieuw verantwoordelijk ZK (overdracht.verantwoordelijk_zorgkantoor)
// Spec iwlz-specs/bemiddelingsregister-1/graphql/notificaties/NIEUWE_OVERDRACHT_ZORGKANTOOR.md:
//   subject  = "Overdracht/{overdrachtID}"
//   recordID = "Overdracht/{overdrachtID}"
// Idem voor GEWIJZIGDE_/VERWIJDERDE_OVERDRACHT_ZORGKANTOOR.
// ============================================================
/**
 * Pure helper: bouw subjectList voor de drie overdracht-events.
 * Geëxporteerd voor unit-testen (geen netwerk/DB-afhankelijkheid).
 * Spec: subject én recordID = "Overdracht/{overdrachtID}" voor alle drie events.
 */
function buildOverdrachtSubjectList(overdrachtId) {
  const ref = `Overdracht/${overdrachtId}`;
  return [{ subject: ref, recordID: ref }];
}

async function notificeerOverdrachtZK(eventType, overdracht, bemiddeling) {
  const uzovi = overdracht.verantwoordelijk_zorgkantoor;
  if (!uzovi) return;
  const overdrachtId = overdracht.overdracht_id;
  logger.info('Notificatie naar verantwoordelijk ZK', { eventType, uzovi, overdrachtId });
  await verstuurNotificatie({
    ontvangerCode:   uzovi,
    ontvangerIDType: 'UZOVI',
    afzenderID:      bemiddeling.verantwoordelijk_zorgkantoor,
    eventType,
    bronEntiteitId:  overdrachtId,
    subjectList:     buildOverdrachtSubjectList(overdrachtId),
  });
}

const notificeerNieuwZorgkantoor              = (o, b) => notificeerOverdrachtZK('NIEUWE_OVERDRACHT_ZORGKANTOOR',       o, b);
const notificeerNieuwZorgkantoorOverdracht    = notificeerNieuwZorgkantoor;
const notificeerGewijzigdeOverdrachtZorgkantoor   = (o, b) => notificeerOverdrachtZK('GEWIJZIGDE_OVERDRACHT_ZORGKANTOOR',   o, b);
const notificeerVerwijderdeOverdrachtZorgkantoor  = (o, b) => notificeerOverdrachtZK('VERWIJDERDE_OVERDRACHT_ZORGKANTOOR',  o, b);


// ============================================================
// BRB0015b: Informatieve notificaties naar overlappende ZA's
// eventType: INFORMATIEVE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER
//
// Overlap-bepaling (spec): B overlapt A als B's periode geheel of
// gedeeltelijk overlapt met A's periode (ingangsdatum t/m einddatum).
//
// Verzend-conditie: B mag op het vaststellingMoment van A niet beëindigd zijn.
// (B.einddatum IS NULL OR B.einddatum >= DATE(A.vaststellingMoment))
//
// recordID = spec van de ONTVANGER (B), niet de nieuwe spec (A).
// Zo weet de ontvanger welke van zijn eigen specs geraakt wordt.
// ============================================================
async function notificeerInformatieveZorgaanbieders(nieuweSpec, bemiddeling) {
  const bemiddelingId = bemiddeling.bemiddeling_id;
  if (!bemiddelingId) return;

  let alleSpecs;
  try {
    alleSpecs = await db.getBemiddelingspecificatiesByBemiddeling(bemiddelingId);
  } catch (err) {
    logger.error('BRB0015b: specs ophalen voor overlap mislukt', { error: err.message });
    return;
  }

  // vaststellingMoment als Date (voor beëindigingscheck)
  const vaststellingDatum = nieuweSpec.vaststelling_moment
    ? new Date(nieuweSpec.vaststelling_moment)
    : new Date();

  const nieuwIngangsdatum = new Date(nieuweSpec.toewijzing_ingangsdatum);
  const nieuwEinddatum    = nieuweSpec.toewijzing_einddatum
    ? new Date(nieuweSpec.toewijzing_einddatum)
    : null;

  const teNotificeren = alleSpecs.filter(spec => {
    // Skip de nieuwe spec zelf
    if (spec.bemiddelingspecificatie_id === nieuweSpec.bemiddelingspecificatie_id) return false;
    // Alleen andere ZA's
    if (spec.instelling === nieuweSpec.instelling) return false;

    const specIngangsdatum = new Date(spec.toewijzing_ingangsdatum);
    const specEinddatum    = spec.toewijzing_einddatum
      ? new Date(spec.toewijzing_einddatum)
      : null;

    // Periode-overlap: B.ingang <= A.eind EN A.ingang <= B.eind
    const bEindNaAIngang = specEinddatum === null || specEinddatum >= nieuwIngangsdatum;
    const aEindNaBIngang = nieuwEinddatum === null || specIngangsdatum <= nieuwEinddatum;
    if (!bEindNaAIngang || !aEindNaBIngang) return false;

    // Verzend-conditie: B niet beëindigd op vaststellingMoment van A
    const nietBeeindigd = specEinddatum === null || specEinddatum >= vaststellingDatum;
    return nietBeeindigd;
  });

  if (teNotificeren.length === 0) {
    logger.info('BRB0015b: geen overlappende ZAs te notificeren', { bemiddelingId });
    return;
  }

  logger.info('BRB0015b: overlappende specs gevonden', {
    nieuwSpecId: nieuweSpec.bemiddelingspecificatie_id,
    aantalOntvangers: teNotificeren.length,
  });

  for (const spec of teNotificeren) {
    await verstuurNotificatie({
      ontvangerCode:   spec.instelling,
      ontvangerIDType: 'AGB',
      afzenderID:      bemiddeling.verantwoordelijk_zorgkantoor,
      eventType:       'INFORMATIEVE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
      bronEntiteitId:  spec.bemiddelingspecificatie_id,
      subjectList: [{
        subject:  `Bemiddeling/${bemiddelingId}`,
        recordID: `Bemiddelingspecificatie/${spec.bemiddelingspecificatie_id}`,
      }],
    }).catch(err =>
      logger.error('BRB0015b: informatieve notificatie mislukt', {
        ontvangerAgb: spec.instelling, error: err.message,
      })
    );
  }
}


// ============================================================
// BRB0068: Notificatie naar ZA na wijziging bemiddelingspecificatie
// eventType: GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER
// Trigger: wijziging van Bemiddelingspecificatie in BR
// Ontvanger: ZA geregistreerd onder instelling in de spec
// ============================================================
async function notificeerGewijzigdeSpecZorgaanbieder(specificatie, bemiddeling) {
  const agbCode = specificatie.instelling;
  if (!agbCode) return;
  logger.info('BRB0068: notificatie ZA na wijziging spec', {
    agbCode, bemiddelingspecificatieId: specificatie.bemiddelingspecificatie_id,
  });
  await verstuurNotificatie({
    ontvangerCode:   agbCode,
    ontvangerIDType: 'AGB',
    afzenderID:      bemiddeling.verantwoordelijk_zorgkantoor,
    eventType:       'GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
    bronEntiteitId:  specificatie.bemiddelingspecificatie_id,
    subjectList: [{
      subject:  `Bemiddeling/${bemiddeling.bemiddeling_id}`,
      recordID: `Bemiddelingspecificatie/${specificatie.bemiddelingspecificatie_id}`,
    }],
  });
}

// ============================================================
// BRB0070: Notificatie naar uitvoerend ZK na nieuwe bemiddelingspecificatie
// eventType: NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR
// Conditioneel: ALLEEN als uitvoerendZorgkantoor ≠ verantwoordelijkZorgkantoor
// ============================================================
async function notificeerNieuweSpecZorgkantoor(specificatie, bemiddeling) {
  const uitvoerendUzovi = specificatie.uitvoerend_zorgkantoor;
  if (!uitvoerendUzovi) return;
  if (uitvoerendUzovi === bemiddeling.verantwoordelijk_zorgkantoor) return;
  logger.info('BRB0070: notificatie uitvoerend ZK na nieuwe spec', {
    uitvoerendUzovi, bemiddelingspecificatieId: specificatie.bemiddelingspecificatie_id,
  });
  await verstuurNotificatie({
    ontvangerCode:   uitvoerendUzovi,
    ontvangerIDType: 'UZOVI',
    afzenderID:      bemiddeling.verantwoordelijk_zorgkantoor,
    eventType:       'NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR',
    bronEntiteitId:  specificatie.bemiddelingspecificatie_id,
    subjectList: [{
      subject:  `Bemiddeling/${bemiddeling.bemiddeling_id}`,
      recordID: `Bemiddelingspecificatie/${specificatie.bemiddelingspecificatie_id}`,
    }],
  });
}

// ============================================================
// BRB0071: Notificatie naar uitvoerend ZK na wijziging bemiddelingspecificatie
// eventType: GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR
// Conditioneel: ALLEEN als uitvoerendZorgkantoor ≠ verantwoordelijkZorgkantoor
// ============================================================
async function notificeerGewijzigdeSpecZorgkantoor(specificatie, bemiddeling) {
  const uitvoerendUzovi = specificatie.uitvoerend_zorgkantoor;
  if (!uitvoerendUzovi) return;
  if (uitvoerendUzovi === bemiddeling.verantwoordelijk_zorgkantoor) return;
  logger.info('BRB0071: notificatie uitvoerend ZK na wijziging spec', {
    uitvoerendUzovi, bemiddelingspecificatieId: specificatie.bemiddelingspecificatie_id,
  });
  await verstuurNotificatie({
    ontvangerCode:   uitvoerendUzovi,
    ontvangerIDType: 'UZOVI',
    afzenderID:      bemiddeling.verantwoordelijk_zorgkantoor,
    eventType:       'GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR',
    bronEntiteitId:  specificatie.bemiddelingspecificatie_id,
    subjectList: [{
      subject:  `Bemiddeling/${bemiddeling.bemiddeling_id}`,
      recordID: `Bemiddelingspecificatie/${specificatie.bemiddelingspecificatie_id}`,
    }],
  });
}

// ============================================================
// BRB0059: Notificatie naar ZA na wijziging regiehouder
// eventType: GEWIJZIGDE_REGIEHOUDER_ZORGAANBIEDER
// Trigger: wijziging van Regiehouder in BR (altijd wijziging van de periode)
// Ontvanger: ZA geregistreerd onder instelling in de Regiehouder
// ============================================================
async function notificeerGewijzigdeRegiehouder(regiehouder, bemiddeling) {
  const agbCode = regiehouder.instelling;
  if (!agbCode) return;
  logger.info('BRB0059: notificatie ZA na wijziging regiehouder', {
    agbCode, regiehouderID: regiehouder.regiehouder_id,
  });
  await verstuurNotificatie({
    ontvangerCode:   agbCode,
    ontvangerIDType: 'AGB',
    afzenderID:      bemiddeling.verantwoordelijk_zorgkantoor,
    eventType:       'GEWIJZIGDE_REGIEHOUDER_ZORGAANBIEDER',
    bronEntiteitId:  regiehouder.regiehouder_id,
    subjectList: [{
      subject:  `Bemiddeling/${bemiddeling.bemiddeling_id}`,
      recordID: `Regiehouder/${regiehouder.regiehouder_id}`,
    }],
  });
}


// ============================================================
// BRB0069: Notificatie naar ZA na verwijdering bemiddelingspecificatie
// eventType: VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER
// Ontvanger: ZA geregistreerd onder instelling in de Bemiddelingspecificatie
// ontvangerIDType: AGB (netwerkpunt.graphql IDTypeEnum is leidend)
// ============================================================
async function notificeerVerwijderdeSpecZorgaanbieder(specificatie, bemiddeling) {
  const agbCode = specificatie.instelling;
  if (!agbCode) return;
  logger.info('BRB0069: notificatie ZA na verwijdering spec', {
    agbCode, bemiddelingspecificatieId: specificatie.bemiddelingspecificatie_id,
  });
  await verstuurNotificatie({
    ontvangerCode:   agbCode,
    ontvangerIDType: 'AGB',
    afzenderID:      bemiddeling.verantwoordelijk_zorgkantoor,
    eventType:       'VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
    bronEntiteitId:  specificatie.bemiddelingspecificatie_id,
    subjectList: [{
      subject:  `Bemiddeling/${bemiddeling.bemiddeling_id}`,
      recordID: `Bemiddelingspecificatie/${specificatie.bemiddelingspecificatie_id}`,
    }],
  });
}

// ============================================================
// BRB0072: Notificatie naar uitvoerend ZK na verwijdering bemiddelingspecificatie
// eventType: VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR
// Conditioneel: ALLEEN als uitvoerendZorgkantoor ≠ verantwoordelijkZorgkantoor
// ============================================================
async function notificeerVerwijderdeSpecZorgkantoor(specificatie, bemiddeling) {
  const uitvoerendUzovi = specificatie.uitvoerend_zorgkantoor;
  if (!uitvoerendUzovi) return;
  if (uitvoerendUzovi === bemiddeling.verantwoordelijk_zorgkantoor) return;
  logger.info('BRB0072: notificatie uitvoerend ZK na verwijdering spec', {
    uitvoerendUzovi, bemiddelingspecificatieId: specificatie.bemiddelingspecificatie_id,
  });
  await verstuurNotificatie({
    ontvangerCode:   uitvoerendUzovi,
    ontvangerIDType: 'UZOVI',
    afzenderID:      bemiddeling.verantwoordelijk_zorgkantoor,
    eventType:       'VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR',
    bronEntiteitId:  specificatie.bemiddelingspecificatie_id,
    subjectList: [{
      subject:  `Bemiddeling/${bemiddeling.bemiddeling_id}`,
      recordID: `Bemiddelingspecificatie/${specificatie.bemiddelingspecificatie_id}`,
    }],
  });
}

// ============================================================
// BRB0073: Notificatie naar ZA na verwijdering regiehouder
// eventType: VERWIJDERDE_REGIEHOUDER_ZORGAANBIEDER
// Ontvanger: ZA geregistreerd onder instelling in de Regiehouder
// ontvangerIDType: AGB (netwerkpunt.graphql IDTypeEnum is leidend)
// ============================================================
async function notificeerVerwijderdeRegiehouder(regiehouder, bemiddeling) {
  const agbCode = regiehouder.instelling;
  if (!agbCode) return;
  logger.info('BRB0073: notificatie ZA na verwijdering regiehouder', {
    agbCode, regiehouderID: regiehouder.regiehouder_id,
  });
  await verstuurNotificatie({
    ontvangerCode:   agbCode,
    ontvangerIDType: 'AGB',
    afzenderID:      bemiddeling.verantwoordelijk_zorgkantoor,
    eventType:       'VERWIJDERDE_REGIEHOUDER_ZORGAANBIEDER',
    bronEntiteitId:  regiehouder.regiehouder_id,
    subjectList: [{
      subject:  `Bemiddeling/${bemiddeling.bemiddeling_id}`,
      recordID: `Regiehouder/${regiehouder.regiehouder_id}`,
    }],
  });
}

module.exports = {
  notificeerZorgaanbiederToewijzing,
  notificeerInformatieveZorgaanbieders,
  notificeerZorgaanbiederRegiehouder,
  notificeerNieuwZorgkantoorOverdracht,
  notificeerGewijzigdeOverdrachtZorgkantoor,
  notificeerVerwijderdeOverdrachtZorgkantoor,
  notificeerGewijzigdeSpecZorgaanbieder,
  notificeerNieuweSpecZorgkantoor,
  notificeerGewijzigdeSpecZorgkantoor,
  notificeerGewijzigdeRegiehouder,
  notificeerVerwijderdeSpecZorgaanbieder,
  notificeerVerwijderdeSpecZorgkantoor,
  notificeerVerwijderdeRegiehouder,
  // Pure helpers (geëxporteerd voor unit-tests)
  buildOverdrachtSubjectList,
};