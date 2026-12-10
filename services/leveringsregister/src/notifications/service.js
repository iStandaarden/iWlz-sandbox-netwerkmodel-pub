'use strict';
/**
 * notifications/service.js — Notificaties vanuit Leveringsregister
 *
 * Conform RFC0008 + netwerkpunt.graphql v1.1 + RFC0014 §4.1.3:
 *   1. Adresboek lookup → tokenEndpointuri + authorizationEndpointuri + resourceEndpointuri
 *   2. Token aanvragen namens de ZA (agbcode:{agb}) met audience = resourceEndpointuri
 *   3. GraphQL mutation zendNotificatie → authorizationEndpointuri (= PEP /notificatie)
 *   4. PEP bepaalt targetUrl via JWT aud-claim — geen tweede adresboek-aanroep
 *
 * Geraadpleegde bronnen:
 *   - netwerkpunt.graphql (IDTypeEnum: AGB, niet AGBCODE — Regel 6: schema wint)
 *   - 14 individuele notificatie-MD bestanden (iWlz-levering/notificaties/)
 *   - RFC0008 §3.3/§3.4/§3.5 (notificatie structuur + flow + voorbeeld)
 *   - RFC0014 §4.1.2/§4.1.3/§4.1.4.2 (scopes, audience, actor-request)
 *   - RFC0022a §3.1.2 (B3 headers)
 *   - BR notifications/service.js (referentiepatroon)
 *   - Afsprakenstelsel Confluence §2.2.1 (IDTypeEnum codes: AGB, KVK, OIN, UZOVI)
 *
 * LR is bronhouder door ZA. Verschil met BR:
 *   - BR: afzender = UZOVI (ZK), ontvanger = AGB (ZA) of UZOVI (ZK)
 *   - LR: afzender = AGB (ZA), ontvanger = UZOVI (ZK) of AGB (ZA)
 *   - Token: access_token.sub = agbcode:{agb} (RFC0014 §4.1.4.2)
 *   - Systeemrolcode: NOTIFICATIE_LEVERING (nieuw, conform adresboek conventie)
 */

const fetchClient  = require('../fetch-client');
const logger = require('../logger');
const db     = require('../db/queries');
const { generateTraceId, generateSpanId, downstreamTraceHeaders } = require('../tracing');
const { emitInspector } = require('../inspector');

const ADRESBOEK_URL = process.env.ADRESBOEK_URL || 'http://adresboek:4000';
const LR_CLIENT_ID  = process.env.LR_CLIENT_ID  || 'leveringsregister';
const OMGEVING      = process.env.NODE_ENV === 'production' ? 'PRD' : 'TST';

// GraphQL mutation conform netwerkpunt.graphql v1.1
// Losse variabelen conform spec-voorbeeld (RFC0008 §3.5)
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
// Systeemrolcode NOTIFICATIE_LEVERING (nieuw, conform adresboek conventie)
// gegevensdienstId: {ontvangerCode}_NOTIFICATIE_{OMGEVING}
// ============================================================
async function getNotificatieService(ontvangerCode, traceId) {
  const gegevensdienstId = `${ontvangerCode}_NOTIFICATIE_${OMGEVING}`;
  try {
    emitInspector({
      traceId,
      component: 'lr',
      fase:      'request',
      type:      'notificatie_lr',
      stap:      'adresboek_request',
      data: {
        gegevensdienstId,
        systeemrolcode:  'NOTIFICATIE_LEVERING',
        adresboekUrl:    `${ADRESBOEK_URL}/services/${encodeURIComponent(gegevensdienstId)}/endpoint/NOTIFICATIE_LEVERING`,
        request_headers: downstreamTraceHeaders(traceId),
      },
    });
    const r = await fetchClient.get(
      `${ADRESBOEK_URL}/services/${encodeURIComponent(gegevensdienstId)}/endpoint/NOTIFICATIE_LEVERING`,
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
      component: 'lr',
      fase:      'response',
      type:      'notificatie_lr',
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
// Stap 2: Token aanvragen namens de ZA (agbcode:{agb})
// RFC0014 §4.1.4.2: access_token.sub = agbcode:{agb}
// audience = resourceEndpointuri (RFC0014 §4.1.3)
// Scope: ontvangerIDType UZOVI → zorgkantoor-scope
//        ontvangerIDType AGB   → zorgaanbieder-scope
// ============================================================
async function getToken(tokenEndpointuri, afzenderAgb, scope, audience, traceId, spanId) {
  try {
    const params = new URLSearchParams({
      grant_type:   'client_credentials',
      client_id:    LR_CLIENT_ID,
      scope,
      access_token: JSON.stringify({ sub: `agbcode:${afzenderAgb}` }),
    });
    if (audience) params.set('audience', audience);
    emitInspector({
      traceId,
      component: 'lr',
      fase:      'request',
      type:      'notificatie_lr',
      stap:      'token_request',
      data: {
        tokenEndpointuri,
        agb:             afzenderAgb,
        audience,
        scope,
        request_headers: {
          'Content-Type':  'application/x-www-form-urlencoded',
          'X-B3-TraceId':  traceId || '',
          'X-B3-SpanId':   spanId  || '',
          'X-B3-Sampled':  '1',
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
    let jwtPayload = null;
    try {
      const parts = (r.data.access_token || '').split('.');
      if (parts.length === 3) jwtPayload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
    } catch (_) {}
    emitInspector({
      traceId,
      component: 'lr',
      fase:      'response',
      type:      'notificatie_lr',
      stap:      'token_ontvangen',
      data: {
        tokenEndpointuri,
        agb:         afzenderAgb,
        expires_in:  r.data?.expires_in || null,
        access_token: r.data?.access_token || null,
        jwt_payload:  jwtPayload,
      },
    });
    return r.data.access_token;
  } catch (err) {
    logger.error('Token ophalen mislukt', { tokenEndpointuri, afzenderAgb, error: err.message });
    return null;
  }
}

// ============================================================
// Stap 3: Notificatie versturen via PEP
// Body: GraphQL mutation zendNotificatie conform netwerkpunt.graphql
// afzenderIDType: AGB (netwerkpunt.graphql IDTypeEnum — NIET AGBCODE)
// ============================================================
async function verstuurNotificatie({
  ontvangerCode,
  ontvangerIDType,   // 'UZOVI' voor ZK, 'AGB' voor ZA
  afzenderID,        // AGB-code van de ZA-bronhouder
  eventType,
  subjectList,
  bronEntiteitId,
}) {
  const logId = await db.logNotificatie(
    eventType, bronEntiteitId, ontvangerCode, ontvangerIDType,
    afzenderID, 'AGB', { subjectList }, null, 'PENDING'
  ).catch(err => {
    logger.warn('logNotificatie DB fout', { error: err.message });
    return null;
  });

  // RFC0022a §3.1.6: LR is originator — genereert TraceId + SpanId per notificatie
  const traceId = generateTraceId();
  const spanId  = generateSpanId();

  // Stap 1: adresboek
  const svc = await getNotificatieService(ontvangerCode, traceId);
  if (!svc) {
    logger.warn('Notificatie overgeslagen: geen adresboek-entry', { ontvangerCode, eventType });
    if (logId) await db.updateNotificatieStatus(logId, null, 'FAILED').catch(err => logger.error('LR updateNotificatieStatus mislukt', { logId, error: err.message }));
    return;
  }

  // Stap 2: token — namens de ZA-bronhouder (agbcode:{agb})
  // Scope conform RFC0014: scope geeft TARGET aan
  //   ontvangerIDType UZOVI (ZK) → zorgkantoor-scope
  //   ontvangerIDType AGB   (ZA) → zorgaanbieder-scope
  const tokenScope = ontvangerIDType === 'AGB'
    ? 'organisaties/zorgaanbieder/notificaties/notificatie:create'
    : 'organisaties/zorgkantoor/notificaties/notificatie:create';
  const token = await getToken(svc.tokenEndpointuri, afzenderID, tokenScope, svc.resourceEndpointuri, traceId, generateSpanId());
  if (!token) {
    if (logId) await db.updateNotificatieStatus(logId, null, 'FAILED').catch(err => logger.error('LR updateNotificatieStatus mislukt', { logId, error: err.message }));
    return;
  }

  // Stap 3: GraphQL mutation naar PEP
  try {
    const requestBody = {
      query:     ZEND_NOTIFICATIE_MUTATION,
      variables: {
        timestamp:       new Date().toISOString(),
        afzenderIDType:  'AGB',   // netwerkpunt.graphql IDTypeEnum: AGB (NIET AGBCODE)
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
      component: 'lr',
      fase:      'request',
      type:      'notificatie_lr',
      stap:      'notificatie_verstuurd',
      data: {
        pepUrl:          svc.authorizationEndpointuri,
        ontvangerID:     ontvangerCode,
        ontvangerIDType,
        afzenderID,
        afzenderIDType:  'AGB',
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
      component: 'lr',
      fase:      'response',
      type:      'notificatie_lr',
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
    if (logId) await db.updateNotificatieStatus(logId, r.status, 'ACKNOWLEDGED').catch(err => logger.error('LR updateNotificatieStatus mislukt', { logId, error: err.message }));
    logger.info('Notificatie verstuurd', {
      eventType, ontvangerCode, notificatieID, httpStatus: r.status,
    });
  } catch (err) {
    const status = err.response?.status || null;
    if (logId) await db.updateNotificatieStatus(logId, status, 'FAILED').catch(err => logger.error('LR updateNotificatieStatus mislukt', { logId, error: err.message }));
    logger.error('Notificatie versturen mislukt', {
      eventType, ontvangerCode, error: err.message, httpStatus: status,
    });
  }
}

// ============================================================
// Helper: stuur ZK-notificatie(s) naar verantwoordelijk + uitvoerend
// Alle 12 leveringperiode/behandelingperiode/uitstelperiode/afstel
// notificaties gaan naar BEIDE (indien afwijkend).
// ============================================================
async function notificeerZorgkantoren(levering, eventType, entiteitNaam, entiteitId) {
  const agbCode = levering.agb_code;
  const bemspecId = levering.bemiddelingspecificatie_id;
  const verantwoordelijkZK = levering.verantwoordelijk_zorgkantoor;
  const uitvoerendZK = levering.uitvoerend_zorgkantoor;

  // ITEM-0040 — Spec-anker: iwlz-specs/leveringsregister-1/graphql/notificaties/README.md
  //   "Een bronhouder is verplicht om de voor die partij gespecificeerde notificaties te verzorgen."
  // Stille fail (logger.warn + return) is in strijd met deze MUST-clause: 12 verplichte
  // ZK-notificatietypes (LRB0017/0019/0020/0028/0030/0031/0036/0038/0039/0043/0044/0045)
  // zouden zonder zichtbaar signaal naar de ZA-bronhouder verloren gaan. Daarom expliciete throw.
  // ITEM-0040 negatief-bewijs: APPLY_PRE_ITEM_0040_STILL_WARN=1 zet het oude gedrag terug
  // zodat unit-tests permanent het pre-fix-pad kunnen verifiëren.
  if (!verantwoordelijkZK) {
    if (process.env.APPLY_PRE_ITEM_0040_STILL_WARN === '1') {
      logger.warn('Notificatie overgeslagen: geen verantwoordelijk ZK', { eventType, leveringId: levering.levering_id });
      return;
    }
    throw new Error(
      `notificeerZorgkantoren: verantwoordelijk_zorgkantoor ontbreekt op levering ${levering.levering_id} — notificatie kan niet verstuurd worden (LR-spec verplicht)`
    );
  }

  // Notificatie naar verantwoordelijk ZK
  await verstuurNotificatie({
    ontvangerCode:   verantwoordelijkZK,
    ontvangerIDType: 'UZOVI',
    afzenderID:      agbCode,
    eventType,
    bronEntiteitId:  entiteitId,
    subjectList: [{
      subject:  `Levering/${bemspecId}`,
      recordID: `${entiteitNaam}/${entiteitId}`,
    }],
  });

  // Notificatie naar uitvoerend ZK (indien afwijkend)
  if (uitvoerendZK && uitvoerendZK !== verantwoordelijkZK) {
    await verstuurNotificatie({
      ontvangerCode:   uitvoerendZK,
      ontvangerIDType: 'UZOVI',
      afzenderID:      agbCode,
      eventType,
      bronEntiteitId:  entiteitId,
      subjectList: [{
        subject:  `Levering/${bemspecId}`,
        recordID: `${entiteitNaam}/${entiteitId}`,
      }],
    });
  }
}

// ============================================================
// LRB0017: Nieuwe Leveringperiode → ZK (verantwoordelijk + uitvoerend)
// eventType: NIEUWE_LEVERINGPERIODE_ZORGKANTOOR
// ============================================================
async function notificeerNieuweLeveringperiode(levering, leveringperiodeId) {
  logger.info('LRB0017: notificatie ZK na nieuwe leveringperiode', {
    leveringperiodeId, agb: levering.agb_code,
  });
  await notificeerZorgkantoren(
    levering, 'NIEUWE_LEVERINGPERIODE_ZORGKANTOOR',
    'Leveringperiode', leveringperiodeId
  );
}

// ============================================================
// LRB0019: Gewijzigde Leveringperiode → ZK
// eventType: GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR
// ============================================================
async function notificeerGewijzigdeLeveringperiode(levering, leveringperiodeId) {
  logger.info('LRB0019: notificatie ZK na gewijzigde leveringperiode', {
    leveringperiodeId, agb: levering.agb_code,
  });
  await notificeerZorgkantoren(
    levering, 'GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR',
    'Leveringperiode', leveringperiodeId
  );
}

// ============================================================
// LRB0020: Verwijderde Leveringperiode → ZK
// eventType: VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR
// ============================================================
async function notificeerVerwijderdeLeveringperiode(levering, leveringperiodeId) {
  logger.info('LRB0020: notificatie ZK na verwijderde leveringperiode', {
    leveringperiodeId, agb: levering.agb_code,
  });
  await notificeerZorgkantoren(
    levering, 'VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR',
    'Leveringperiode', leveringperiodeId
  );
}

// ============================================================
// LRB0028: Nieuwe Behandelingperiode → ZK
// eventType: NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR
// ============================================================
async function notificeerNieuweBehandelingperiode(levering, behandelingperiodeId) {
  logger.info('LRB0028: notificatie ZK na nieuwe behandelingperiode', {
    behandelingperiodeId, agb: levering.agb_code,
  });
  await notificeerZorgkantoren(
    levering, 'NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR',
    'Behandelingperiode', behandelingperiodeId
  );
}

// ============================================================
// LRB0030: Gewijzigde Behandelingperiode → ZK
// eventType: GEWIJZIGDE_BEHANDELINGPERIODE_ZORGKANTOOR
// (MD-bestand: GEWIJZIGDE_BEHANDELINGPERIODE, NIET BEHANDELPERIODE)
// ============================================================
async function notificeerGewijzigdeBehandelingperiode(levering, behandelingperiodeId) {
  logger.info('LRB0030: notificatie ZK na gewijzigde behandelingperiode', {
    behandelingperiodeId, agb: levering.agb_code,
  });
  await notificeerZorgkantoren(
    levering, 'GEWIJZIGDE_BEHANDELINGPERIODE_ZORGKANTOOR',
    'Behandelingperiode', behandelingperiodeId
  );
}

// ============================================================
// LRB0031: Verwijderde Behandelingperiode → ZK
// eventType: VERWIJDERDE_BEHANDELINGPERIODE_ZORGKANTOOR
// ============================================================
async function notificeerVerwijderdeBehandelingperiode(levering, behandelingperiodeId) {
  logger.info('LRB0031: notificatie ZK na verwijderde behandelingperiode', {
    behandelingperiodeId, agb: levering.agb_code,
  });
  await notificeerZorgkantoren(
    levering, 'VERWIJDERDE_BEHANDELINGPERIODE_ZORGKANTOOR',
    'Behandelingperiode', behandelingperiodeId
  );
}

// ============================================================
// LRB0036: Nieuwe Uitstelperiode → ZK
// eventType: NIEUWE_UITSTELPERIODE_ZORGKANTOOR
// ============================================================
async function notificeerNieuweUitstelperiode(levering, uitstelperiodeId) {
  logger.info('LRB0036: notificatie ZK na nieuwe uitstelperiode', {
    uitstelperiodeId, agb: levering.agb_code,
  });
  await notificeerZorgkantoren(
    levering, 'NIEUWE_UITSTELPERIODE_ZORGKANTOOR',
    'Uitstelperiode', uitstelperiodeId
  );
}

// ============================================================
// LRB0038: Gewijzigde Uitstelperiode → ZK
// eventType: GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR
// ============================================================
async function notificeerGewijzigdeUitstelperiode(levering, uitstelperiodeId) {
  logger.info('LRB0038: notificatie ZK na gewijzigde uitstelperiode', {
    uitstelperiodeId, agb: levering.agb_code,
  });
  await notificeerZorgkantoren(
    levering, 'GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR',
    'Uitstelperiode', uitstelperiodeId
  );
}

// ============================================================
// LRB0039: Verwijderde Uitstelperiode → ZK
// eventType: VERWIJDERDE_UITSTELPERIODE_ZORGKANTOOR
// ============================================================
async function notificeerVerwijderdeUitstelperiode(levering, uitstelperiodeId) {
  logger.info('LRB0039: notificatie ZK na verwijderde uitstelperiode', {
    uitstelperiodeId, agb: levering.agb_code,
  });
  await notificeerZorgkantoren(
    levering, 'VERWIJDERDE_UITSTELPERIODE_ZORGKANTOOR',
    'Uitstelperiode', uitstelperiodeId
  );
}

// ============================================================
// LRB0043: Nieuw Afstel → ZK
// eventType: NIEUW_AFSTEL_ZORGKANTOOR
// ============================================================
async function notificeerNieuwAfstel(levering, afstelId) {
  logger.info('LRB0043: notificatie ZK na nieuw afstel', {
    afstelId, agb: levering.agb_code,
  });
  await notificeerZorgkantoren(
    levering, 'NIEUW_AFSTEL_ZORGKANTOOR',
    'Afstel', afstelId
  );
}

// ============================================================
// LRB0044: Gewijzigd Afstel → ZK
// eventType: GEWIJZIGD_AFSTEL_ZORGKANTOOR
// ============================================================
async function notificeerGewijzigdAfstel(levering, afstelId) {
  logger.info('LRB0044: notificatie ZK na gewijzigd afstel', {
    afstelId, agb: levering.agb_code,
  });
  await notificeerZorgkantoren(
    levering, 'GEWIJZIGD_AFSTEL_ZORGKANTOOR',
    'Afstel', afstelId
  );
}

// ============================================================
// LRB0045: Verwijderd Afstel → ZK
// eventType: VERWIJDERD_AFSTEL_ZORGKANTOOR
// ============================================================
async function notificeerVerwijderdAfstel(levering, afstelId) {
  logger.info('LRB0045: notificatie ZK na verwijderd afstel', {
    afstelId, agb: levering.agb_code,
  });
  await notificeerZorgkantoren(
    levering, 'VERWIJDERD_AFSTEL_ZORGKANTOOR',
    'Afstel', afstelId
  );
}

// ============================================================
// LRB0055: Nieuw Verzoek → ALLEEN verantwoordelijk ZK
// eventType: NIEUW_VERZOEK_ZORGKANTOOR
// Let op: NIET ook naar uitvoerend ZK (spec zegt alleen verantwoordelijk)
// ============================================================
async function notificeerNieuwVerzoek(levering, verzoekId) {
  const agbCode = levering.agb_code;
  const verantwoordelijkZK = levering.verantwoordelijk_zorgkantoor;

  // ITEM-0040 — Spec-anker: iwlz-specs/leveringsregister-1/graphql/notificaties/README.md
  //   "Een bronhouder is verplicht om de voor die partij gespecificeerde notificaties te verzorgen."
  // LRB0055 / NIEUW_VERZOEK_ZORGKANTOOR is het 13e verplichte ZK-notificatietype. Stille fail
  // hier liet eerder dit type onopgemerkt wegvallen; expliciete throw zorgt voor signaal in
  // logger.error (via fire-and-forget .catch in mutations.js) zodat het detecteerbaar wordt.
  // Toggle APPLY_PRE_ITEM_0040_STILL_WARN=1 herstelt het oude gedrag voor negatief-bewijs.
  if (!verantwoordelijkZK) {
    if (process.env.APPLY_PRE_ITEM_0040_STILL_WARN === '1') {
      logger.warn('LRB0055: notificatie overgeslagen: geen verantwoordelijk ZK', { verzoekId });
      return;
    }
    throw new Error(
      `notificeerNieuwVerzoek: verantwoordelijk_zorgkantoor ontbreekt op verzoek ${verzoekId} — notificatie kan niet verstuurd worden (LRB0055, LR-spec verplicht)`
    );
  }

  logger.info('LRB0055: notificatie verantwoordelijk ZK na nieuw verzoek', {
    verzoekId, verantwoordelijkZK, agb: agbCode,
  });

  await verstuurNotificatie({
    ontvangerCode:   verantwoordelijkZK,
    ontvangerIDType: 'UZOVI',
    afzenderID:      agbCode,
    eventType:       'NIEUW_VERZOEK_ZORGKANTOOR',
    bronEntiteitId:  verzoekId,
    subjectList: [{
      subject:  `Levering/${levering.bemiddelingspecificatie_id}`,
      recordID: `Verzoek/${verzoekId}`,
    }],
  });
}

// ============================================================
// LRB0058: Nieuwe VerzoekAanbieder → de aanbieder in VerzoekAanbieder
// eventType: NIEUW_VERZOEKAANBIEDER_AANBIEDER
// afzender: AGB (de registrerende ZA / regiehouder)
// ontvanger: AGB (de aanbieder in VerzoekAanbieder)
// subject: Verzoek/{verzoekID}  recordID: VerzoekAanbieder/{verzoekAanbiederID}
// ============================================================
async function notificeerNieuweVerzoekAanbieder(levering, verzoekId, verzoekAanbiederRow) {
  const ontvangerAgb = verzoekAanbiederRow.aanbieder;
  const afzenderAgb = levering.agb_code;

  // Niet notificeren als ontvanger = afzender (de regiehouder zelf)
  if (ontvangerAgb === afzenderAgb) {
    logger.info('LRB0058: overgeslagen — ontvanger is afzender', { ontvangerAgb });
    return;
  }

  logger.info('LRB0058: notificatie ZA na nieuwe verzoekAanbieder', {
    verzoekAanbiederId: verzoekAanbiederRow.verzoekaanbieder_id,
    ontvangerAgb, afzenderAgb,
  });

  await verstuurNotificatie({
    ontvangerCode:   ontvangerAgb,
    ontvangerIDType: 'AGB',
    afzenderID:      afzenderAgb,
    eventType:       'NIEUW_VERZOEKAANBIEDER_AANBIEDER',
    bronEntiteitId:  verzoekAanbiederRow.verzoekaanbieder_id,
    subjectList: [{
      subject:  `Verzoek/${verzoekId}`,
      recordID: `VerzoekAanbieder/${verzoekAanbiederRow.verzoekaanbieder_id}`,
    }],
  });
}

module.exports = {
  // Leveringperiode (LRB0017, LRB0019, LRB0020)
  notificeerNieuweLeveringperiode,
  notificeerGewijzigdeLeveringperiode,
  notificeerVerwijderdeLeveringperiode,
  // Behandelingperiode (LRB0028, LRB0030, LRB0031)
  notificeerNieuweBehandelingperiode,
  notificeerGewijzigdeBehandelingperiode,
  notificeerVerwijderdeBehandelingperiode,
  // Uitstelperiode (LRB0036, LRB0038, LRB0039)
  notificeerNieuweUitstelperiode,
  notificeerGewijzigdeUitstelperiode,
  notificeerVerwijderdeUitstelperiode,
  // Afstel (LRB0043, LRB0044, LRB0045)
  notificeerNieuwAfstel,
  notificeerGewijzigdAfstel,
  notificeerVerwijderdAfstel,
  // Verzoek (LRB0055)
  notificeerNieuwVerzoek,
  // VerzoekAanbieder (LRB0058)
  notificeerNieuweVerzoekAanbieder,
};
