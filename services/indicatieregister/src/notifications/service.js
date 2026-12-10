'use strict';
/**
 * notifications/service.js — Notificaties vanuit Indicatieregister
 *
 * Conform afsprakenstelsel iWlz-netwerkmodel + RFC0008 + RFC0014 §4.1.3:
 *   1. Adresboek lookup → tokenEndpointuri + authorizationEndpointuri + resourceEndpointuri
 *   2. Token aanvragen met audience = resourceEndpointuri (RFC0014 §4.1.3)
 *   3. GraphQL mutation zendNotificatie → authorizationEndpointuri (= PEP /notificatie)
 *   4. PEP bepaalt targetUrl via JWT aud-claim — geen tweede adresboek-aanroep
 *
 * IR stuurt NOOIT rechtstreeks naar het portaal. PEP doet de routing.
 *
 * afzenderID: 62253778 (KVK CIZ), afzenderIDType: KVK
 * Bron: afsprakenstelsel §2.2.1
 */

const fetchClient  = require('../fetch-client');
const logger = require('../logger');
const db     = require('../db/queries');
const { generateTraceId, generateSpanId, downstreamTraceHeaders } = require('../tracing');
const { emitInspector } = require('../inspector');

const ADRESBOEK_URL = process.env.ADRESBOEK_URL || 'http://adresboek:4000';
const IR_CLIENT_ID  = process.env.IR_CLIENT_ID  || 'indicatieregister';
const OMGEVING      = process.env.NODE_ENV === 'production' ? 'PRD' : 'TST';
const CIZ_KVK       = '62253778'; // KVK-nummer CIZ, conform afsprakenstelsel §2.2.1

// GraphQL mutation conform netwerkpunt.graphql + afsprakenstelsel §3.6.1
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
// IR gebruikt {uzovi}_NOTIFICATIE_TST met systeemrolcode NOTIFICATIE_INDICATIE.
// ============================================================
async function getNotificatieService(uzovi, traceId) {
  const gegevensdienstId = `${uzovi}_NOTIFICATIE_${OMGEVING}`;
  try {
    emitInspector({
      traceId,
      component: 'ir',
      fase:      'request',
      type:      'notificatie_ciz',
      stap:      'adresboek_request',
      data: {
        gegevensdienstId,
        systeemrolcode:  'NOTIFICATIE_INDICATIE',
        adresboekUrl:    `${ADRESBOEK_URL}/services/${encodeURIComponent(gegevensdienstId)}/endpoint/NOTIFICATIE_INDICATIE`,
        request_headers: downstreamTraceHeaders(traceId),
      },
    });

    const r = await fetchClient.get(
      `${ADRESBOEK_URL}/services/${encodeURIComponent(gegevensdienstId)}/endpoint/NOTIFICATIE_INDICATIE`,
      {
        timeout: 3000,
        headers: { ...downstreamTraceHeaders(traceId) },
      }
    );

    const { authorizationEndpointuri, tokenEndpointuri, resourceEndpointuri } = r.data;
    if (!tokenEndpointuri || !authorizationEndpointuri || !resourceEndpointuri) {
      logger.warn('IR Adresboek: ontbrekende endpoints', { gegevensdienstId });
      return null;
    }

    emitInspector({
      traceId,
      component: 'ir',
      fase:      'response',
      type:      'notificatie_ciz',
      stap:      'adresboek_response',
      data: {
        gegevensdienstId,
        authorizationEndpointuri,
        tokenEndpointuri,
        resourceEndpointuri,
        response_body:    r.data,
        response_headers: r.headers,
      },
    });

    return { tokenEndpointuri, authorizationEndpointuri, resourceEndpointuri };
  } catch (err) {
    if (err.response?.status === 404) {
      logger.warn('IR Adresboek: dienst niet gevonden', { gegevensdienstId });
      return null;
    }
    logger.error('IR Adresboek niet bereikbaar', { error: err.message });
    return null;
  }
}

// ============================================================
// Stap 2: Token aanvragen
// access_token.sub = 'kvk:62253778' → auth-server zet instantie_type: 'KVK'
// audience = resourceEndpointuri conform RFC0014 §4.1.3
// scope: CIZ verstuurt naar ZK → zorgkantoor-scope
// ============================================================
async function getToken(tokenEndpointuri, scope, audience, traceId, spanId) {
  const params = new URLSearchParams({
    grant_type:   'client_credentials',
    client_id:    IR_CLIENT_ID,
    scope,
    access_token: JSON.stringify({ sub: `kvk:${CIZ_KVK}` }),
  });
  if (audience) params.set('audience', audience);

  const requestHeaders = {
    'Content-Type':  'application/x-www-form-urlencoded',
    'X-B3-TraceId':  traceId || '',
    'X-B3-SpanId':   spanId  || '',
    'X-B3-Sampled':  '1',
  };

  emitInspector({
    traceId,
    component: 'ir',
    fase:      'request',
    type:      'notificatie_ciz',
    stap:      'token_request',
    data: {
      tokenEndpointuri,
      audience,
      scope,
      request_headers: requestHeaders,
      request_body: {
        grant_type: 'client_credentials',
        client_id:  IR_CLIENT_ID,
        scope,
        audience,
      },
    },
  });

  try {
    const r = await fetchClient.post(tokenEndpointuri, params, {
      headers: requestHeaders,
      timeout: 5000,
    });

    let jwtPayload = null;
    try {
      const parts = (r.data.access_token || '').split('.');
      if (parts.length === 3) jwtPayload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
    } catch (_) {}

    emitInspector({
      traceId,
      component: 'ir',
      fase:      'response',
      type:      'notificatie_ciz',
      stap:      'token_ontvangen',
      data: {
        tokenEndpointuri,
        expires_in:   r.data?.expires_in || null,
        access_token: r.data?.access_token || null,
        jwt_payload:  jwtPayload,
      },
    });

    return r.data.access_token;
  } catch (err) {
    logger.error('IR Token ophalen mislukt', { tokenEndpointuri, error: err.message });
    return null;
  }
}

// ============================================================
// Stap 3: Notificatie versturen via PEP
// ============================================================
async function verstuurNotificatie({ uzovi, eventType, wlzIndicatieId }) {
  const logId = await db.writeNotificatieLog({
    eventType,
    wlzIndicatieId,
    ontvanger: uzovi,
    payload:   {},
    status:    'WACHT',
  }).catch(err => {
    logger.warn('IR writeNotificatieLog DB fout', { error: err.message });
    return null;
  });

  // RFC0022a §3.1.6: IR is originator — genereert TraceId + SpanId per notificatie
  const traceId = generateTraceId();
  const spanId  = generateSpanId();

  // Stap 1: adresboek
  const svc = await getNotificatieService(uzovi, traceId);
  if (!svc) {
    logger.warn('IR Notificatie overgeslagen: geen adresboek-entry', { uzovi, eventType });
    if (logId) await db.updateNotificatieStatus(logId, null, 'MISLUKT').catch(err => logger.error('IR updateNotificatieStatus mislukt', { logId, error: err.message }));
    return;
  }

  // Stap 2: token — CIZ (KVK) stuurt naar ZK (UZOVI) → zorgkantoor-scope
  const tokenScope = 'organisaties/zorgkantoor/notificaties/notificatie:create';
  const token = await getToken(svc.tokenEndpointuri, tokenScope, svc.resourceEndpointuri, traceId, generateSpanId());
  if (!token) {
    if (logId) await db.updateNotificatieStatus(logId, null, 'MISLUKT').catch(err => logger.error('IR updateNotificatieStatus mislukt', { logId, error: err.message }));
    return;
  }

  // Stap 3: GraphQL mutation naar PEP
  const requestBody = {
    query:     ZEND_NOTIFICATIE_MUTATION,
    variables: {
      timestamp:       new Date().toISOString(),
      afzenderIDType:  'KVK',
      afzenderID:      CIZ_KVK,
      ontvangerIDType: 'UZOVI',
      ontvangerID:     uzovi,
      eventType,
      subjectList: [{
        subject:  `WlzIndicatie/${wlzIndicatieId}`,
        recordID: `WlzIndicatie/${wlzIndicatieId}`,
      }],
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
    component: 'ir',
    fase:      'request',
    type:      'notificatie_ciz',
    stap:      'notificatie_verstuurd',
    data: {
      pepUrl:          svc.authorizationEndpointuri,
      ontvangerID:     uzovi,
      ontvangerIDType: 'UZOVI',
      afzenderID:      CIZ_KVK,
      afzenderIDType:  'KVK',
      eventType,
      subjectList:     requestBody.variables.subjectList,
      request_headers: requestHeaders,
      request_body:    requestBody,
    },
  });

  try {
    const r = await fetchClient.post(svc.authorizationEndpointuri, requestBody, {
      headers: requestHeaders,
      timeout: 8000,
    });

    const notificatieID = r.data?.data?.zendNotificatie?.notificatieID;
    emitInspector({
      traceId,
      component: 'ir',
      fase:      'response',
      type:      'notificatie_ciz',
      stap:      'notificatie_response',
      data: {
        ontvangerID:      uzovi,
        ontvangerIDType:  'UZOVI',
        eventType,
        notificatieID,
        httpStatus:       r.status,
        response_body:    r.data,
        response_headers: r.headers,
      },
    });

    if (logId) await db.updateNotificatieStatus(logId, r.status, 'BEVESTIGD').catch(err => logger.error('IR updateNotificatieStatus mislukt', { logId, error: err.message }));
    logger.info('IR Notificatie verstuurd', { eventType, uzovi, notificatieID, httpStatus: r.status });
  } catch (err) {
    const status = err.response?.status || null;
    if (logId) await db.updateNotificatieStatus(logId, status, 'MISLUKT').catch(err => logger.error('IR updateNotificatieStatus mislukt', { logId, error: err.message }));
    logger.error('IR Notificatie versturen mislukt', { eventType, uzovi, error: err.message });
  }
}

// ============================================================
// NIEUWE_INDICATIE_ZORGKANTOOR: alleen initieel verantwoordelijk ZK
// ============================================================
async function notificeerNieuweIndicatie(wlzIndicatieId, initieelZkUzovi) {
  let uzovi = initieelZkUzovi;
  if (!uzovi) {
    const indicatie = await db.getIndicatieById(wlzIndicatieId).catch(() => null);
    uzovi = indicatie?.initieel_verantwoordelijk_zorgkantoor || null;
  }
  if (!uzovi) {
    logger.warn('IR: notificeerNieuweIndicatie: geen uzovi gevonden', { wlzIndicatieId });
    return;
  }
  logger.info('IR: notificatie NIEUWE_INDICATIE_ZORGKANTOOR', { wlzIndicatieId, uzovi });
  await verstuurNotificatie({
    uzovi,
    eventType:      'NIEUWE_INDICATIE_ZORGKANTOOR',
    wlzIndicatieId,
  });
}

// ============================================================
// VERVALLEN_INDICATIE_ZORGKANTOOR: initieel ZK + alle ZKs uit BR
// IRB0033: CIZ raadpleegt BR via PEP (QBR-0010-CIZ) om alle
// betrokken ZK's te vinden (huidig, voormalig, toekomstig).
// ============================================================
async function notificeerVervallenIndicatie(wlzIndicatieId, initieelZkUzovi, brZorgkantoren) {
  let initieelUzovi = initieelZkUzovi;
  if (!initieelUzovi) {
    const indicatie = await db.getIndicatieById(wlzIndicatieId).catch(() => null);
    initieelUzovi = indicatie?.initieel_verantwoordelijk_zorgkantoor || null;
  }

  // IRB0033: Haal betrokken ZK's op uit BR als deze niet al meegegeven zijn
  let brZks = brZorgkantoren || [];
  if (brZks.length === 0 && initieelUzovi) {
    try {
      const { haalBetrokkenZorgkantoren } = require('../graphql/queries-br');
      brZks = await haalBetrokkenZorgkantoren(wlzIndicatieId, initieelUzovi);
    } catch (err) {
      logger.warn('IR notificeerVervallenIndicatie: BR raadpleging mislukt — alleen initieel ZK', {
        wlzIndicatieId, initieelUzovi, error: err.message,
      });
    }
  }

  const ontvangers = new Set();
  if (initieelUzovi) ontvangers.add(initieelUzovi);
  for (const uzovi of brZks) {
    if (uzovi) ontvangers.add(uzovi);
  }
  if (ontvangers.size === 0) {
    logger.warn('IR notificeerVervallenIndicatie: geen ontvangers', { wlzIndicatieId });
    return;
  }
  logger.info('IR: notificatie VERVALLEN_INDICATIE_ZORGKANTOOR', {
    wlzIndicatieId, aantalOntvangers: ontvangers.size, ontvangers: [...ontvangers],
  });
  await Promise.allSettled(
    [...ontvangers].map(uzovi =>
      verstuurNotificatie({ uzovi, eventType: 'VERVALLEN_INDICATIE_ZORGKANTOOR', wlzIndicatieId })
    )
  );
}

module.exports = { notificeerNieuweIndicatie, notificeerVervallenIndicatie };
