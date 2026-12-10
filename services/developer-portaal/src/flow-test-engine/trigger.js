// ═══════════════════════════════════════════════════════════════════
// trigger.js — Notificatie-triggering voor de flow-test-engine
// ───────────────────────────────────────────────────────────────────
// De engine triggert de notificatie in twee modi (AC-8):
//
// 1. 'echt' — de complete keten:
//    adresboek-lookup → auth-server token → PEP `/notificatie` (die op
//    zijn beurt naar de virtuele-ZA notificatie-endpoint van dit
//    developer-portaal doorstuurt). Voor FLOW-ZA-01/03 is de bronhouder
//    het verantwoordelijke zorgkantoor (BR), dus afzender-IDType = UZOVI
//    en afzenderID = UZOVI van de fixture-cliënt (bv. 5508 voor casus 01A).
//    De ontvangerIDType is `AGB` conform IDTypeEnum in
//    iwlz-specs/generiek/schema.md — merk op dat de notificatie-MDs
//    (bv. NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER.md) `AGBCODE`
//    tonen als voorbeeld-waarde. De generieke IDTypeEnum is de leidende
//    bron; MD-voorbeelden zijn informatief (feedback_notificatie_md_
//    informatief_niet_normatief).
//
// 2. 'gefaked' — engine POST rechtstreeks naar het interne notificatie-
//    ontvanger-endpoint (`/api/flowtest/ontvang-notificatie`) met een
//    kale REST-payload. Adresboek/token/PEP worden overgeslagen.
//
// De helper `bouwTriggerPayload` is puur (geen HTTP-calls) zodat hij
// unit-testbaar is.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const { nieuweTracingHeaders } = require('./raadpleger');
// ITEM-0173 Fase 1 — `registry.uuid(klasse, fixtureRef, 1)` levert
// deterministische UUIDs voor LR-recordIdPrefixen (VerzoekAanbieder,
// Verzoek, Leveringperiode, Behandelingperiode, Uitstelperiode, Afstel).
// Zelfde bron als `bouwLrResponse` in bronhouder-referentie-producer.js,
// zodat de recordID die de trigger noemt gecorreleerd is aan de LR-record
// die de referentie-producer neerzet.
const fixturesRegistry = require('../fixtures').registry;

function bouwTriggerPayload({ flow, fixtureData, timestamp }) {
  const {
    bemiddelingspecificatieID,
    bemiddelingID,
    uzovi,
    virtueleZaAgb,
  } = fixtureData;

  const eventType = flow.trigger;
  const nu = timestamp || new Date().toISOString();

  const subject = bemiddelingID
    ? `Bemiddeling/${bemiddelingID}`
    : `Bemiddelingspecificatie/${bemiddelingspecificatieID}`;
  const recordID = `Bemiddelingspecificatie/${bemiddelingspecificatieID}`;

  return {
    // Notificatie-schema uit iwlz-specs/generiek/schema.md (netwerkpunt.graphql).
    // afzenderIDType/ontvangerIDType zijn IDTypeEnum-waarden (AGB, BSN, KVK,
    // OIN, UZOVI); zie ook feedback_notificatie_md_informatief_niet_normatief
    // — de notificatie-MDs tonen 'AGBCODE' in voorbeelden, maar de enum
    // heeft alleen 'AGB'.
    afzenderIDType: 'UZOVI',
    afzenderID:     String(uzovi),
    ontvangerIDType: 'AGB',
    ontvangerID:     String(virtueleZaAgb),
    ontvangerKenmerk: null,
    eventType,
    timestamp: nu,
    subjectList: [{ subject, recordID }],
  };
}

// ITEM-0082 — Laag-2-bedrijfssituaties bundelen meerdere notificatie-atomen
// (`flow.triggers[]`). Voor elk atoom bouwt de runner een payload op basis van
// `atoomEntry.recordIdPrefix`:
//
//   - 'Bemiddelingspecificatie': hergebruikt de bestaande logica (
//     A-BEMSPEC-NIEUW, backward-compatible met bouwTriggerPayload).
//   - 'Regiehouder': A-REGIEH-NIEUW (nieuw, S1). Payload per
//     NIEUWE_REGIEHOUDER_ZORGAANBIEDER.md:
//       subject  = "Bemiddeling/{bemiddelingID}"
//       recordID = "Regiehouder/{regiehouderID}"
//     ontvangerIDType='AGB' (IDTypeEnum) i.p.v. het informatieve
//     'AGBCODE'-voorbeeld in de notificatie-MD (zie feedback_notificatie_
//     md_informatief_niet_normatief).
//
// Uitbreidbaar: latere situaties (S2+) voegen hier nieuwe `recordIdPrefix`-
// takken toe zonder de bestaande gedragingen te raken.
// ITEM-0173 Fase 1 — LR-recordIdPrefixen. Zelfde spec-bron per prefix:
// iwlz-specs/leveringsregister-1/graphql/notificaties/*.md.
//   VerzoekAanbieder: subject 'Verzoek/{verzoekID}', recordID
//     'VerzoekAanbieder/{verzoekAanbiederID}', afz='AGB' (bronhouder-ZA),
//     ontv='AGB' (raadplegende aanbieder = virtueleZaAgb in sandbox).
//   Verzoek / Leveringperiode / Behandelingperiode / Uitstelperiode /
//     Afstel: subject 'Levering/{bemiddelingspecificatieID}', recordID
//     '{prefix}/{...ID}', afz='AGB', ontv='UZOVI' (naar het zorgkantoor).
// IDTypeEnum uit iwlz-specs/generiek/schema.md: 'AGB' (NIET 'AGBCODE';
// de MDs tonen 'AGBCODE' als voorbeeld — informatief).
const LR_PREFIX_ZK = new Set([
  'Verzoek', 'Leveringperiode', 'Behandelingperiode', 'Uitstelperiode', 'Afstel',
]);

function bouwTriggerPayloadVoorAtoom(atoomEntry, fixtureData, timestamp) {
  if (!atoomEntry || typeof atoomEntry !== 'object') {
    throw new Error('bouwTriggerPayloadVoorAtoom: atoomEntry (object) verplicht');
  }
  const { trigger: eventType, recordIdPrefix } = atoomEntry;
  if (!eventType) throw new Error('bouwTriggerPayloadVoorAtoom: atoomEntry.trigger verplicht');
  if (!recordIdPrefix) throw new Error('bouwTriggerPayloadVoorAtoom: atoomEntry.recordIdPrefix verplicht');
  const nu = timestamp || new Date().toISOString();
  const {
    bemiddelingspecificatieID, bemiddelingID, uzovi, virtueleZaAgb,
    regiehouderID, fixtureRef,
  } = fixtureData;

  let subject;
  let recordID;
  let afzenderIDType = 'UZOVI';
  let afzenderID     = String(uzovi);
  let ontvangerIDType = 'AGB';
  let ontvangerID     = String(virtueleZaAgb);

  if (recordIdPrefix === 'Bemiddelingspecificatie') {
    subject  = bemiddelingID
      ? `Bemiddeling/${bemiddelingID}`
      : `Bemiddelingspecificatie/${bemiddelingspecificatieID}`;
    recordID = `Bemiddelingspecificatie/${bemiddelingspecificatieID}`;
  } else if (recordIdPrefix === 'Regiehouder') {
    if (!bemiddelingID) {
      throw new Error('bouwTriggerPayloadVoorAtoom[Regiehouder]: fixtureData.bemiddelingID ontbreekt');
    }
    if (!regiehouderID) {
      throw new Error('bouwTriggerPayloadVoorAtoom[Regiehouder]: fixtureData.regiehouderID ontbreekt (zie AC-4a)');
    }
    subject  = `Bemiddeling/${bemiddelingID}`;
    recordID = `Regiehouder/${regiehouderID}`;
  } else if (recordIdPrefix === 'VerzoekAanbieder') {
    // ITEM-0173 Fase 1 (AC 1.2) — spec: NIEUW_VERZOEKAANBIEDER_AANBIEDER.md.
    // afzender=AGB (bronhouder-ZA), ontvanger=AGB (raadplegende aanbieder).
    if (!fixtureRef) {
      throw new Error(
        'bouwTriggerPayloadVoorAtoom[VerzoekAanbieder]: fixtureData.fixtureRef ontbreekt ' +
        '(nodig voor deterministische UUIDs via registry.uuid; zie ITEM-0173 AC 1.1)'
      );
    }
    afzenderIDType  = 'AGB';
    afzenderID      = String(virtueleZaAgb);
    ontvangerIDType = 'AGB';
    ontvangerID     = String(virtueleZaAgb);
    subject  = `Verzoek/${fixturesRegistry.uuid('Verzoek', fixtureRef, 1)}`;
    recordID = `VerzoekAanbieder/${fixturesRegistry.uuid('VerzoekAanbieder', fixtureRef, 1)}`;
  } else if (LR_PREFIX_ZK.has(recordIdPrefix)) {
    // ITEM-0173 Fase 1 (AC 1.2) — vijf LR-ZK-notificaties (Verzoek,
    // Leveringperiode, Behandelingperiode, Uitstelperiode, Afstel).
    // Subject = 'Levering/{bemiddelingspecificatieID}'; recordID =
    // '{prefix}/{...ID}'. afz='AGB' (bronhouder-ZA), ontv='UZOVI'
    // (verantwoordelijk zorgkantoor van de bemiddeling).
    if (!fixtureRef) {
      throw new Error(
        `bouwTriggerPayloadVoorAtoom[${recordIdPrefix}]: fixtureData.fixtureRef ontbreekt ` +
        '(nodig voor deterministische UUIDs via registry.uuid; zie ITEM-0173 AC 1.1)'
      );
    }
    if (!bemiddelingspecificatieID) {
      throw new Error(
        `bouwTriggerPayloadVoorAtoom[${recordIdPrefix}]: fixtureData.bemiddelingspecificatieID ontbreekt`
      );
    }
    afzenderIDType  = 'AGB';
    afzenderID      = String(virtueleZaAgb);
    ontvangerIDType = 'UZOVI';
    ontvangerID     = String(uzovi);
    subject  = `Levering/${bemiddelingspecificatieID}`;
    recordID = `${recordIdPrefix}/${fixturesRegistry.uuid(recordIdPrefix, fixtureRef, 1)}`;
  } else {
    throw new Error(`bouwTriggerPayloadVoorAtoom: onbekend recordIdPrefix '${recordIdPrefix}'`);
  }

  return {
    afzenderIDType,
    afzenderID,
    ontvangerIDType,
    ontvangerID,
    ontvangerKenmerk: null,
    eventType,
    timestamp: nu,
    subjectList: [{ subject, recordID }],
  };
}

// Trigger notificatie in echt-modus via PEP `/notificatie`. Retourneert
// { httpStatus, ackBody, request, response } voor rapportage-doeleinden.
// Gooit Error bij netwerk-/adresboek-/token-fouten.
async function triggerEchtEnd2End({ flow, payload, ctx }) {
  const fetchClient = ctx.httpClient || require('../fetch-client');
  const virtueleZaAgb = payload.ontvangerID;

  // Bepaal systeemrolcode uit event-type. Voor FLOW-ZA-01/03 zit die
  // altijd in de BR-namespace. In toekomstige LR-flows (07/08) zal
  // NOTIFICATIE_LEVERING nodig zijn; we volgen dezelfde detectie als in
  // server.js /api/notificatie/simuleer.
  const LR_EVENTS = new Set([
    'NIEUWE_LEVERINGPERIODE_ZORGKANTOOR','GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR','VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR',
    'NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR','GEWIJZIGDE_BEHANDELINGPERIODE_ZORGKANTOOR','VERWIJDERDE_BEHANDELINGPERIODE_ZORGKANTOOR',
    'NIEUWE_UITSTELPERIODE_ZORGKANTOOR','GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR','VERWIJDERDE_UITSTELPERIODE_ZORGKANTOOR',
    'NIEUW_AFSTEL_ZORGKANTOOR','GEWIJZIGD_AFSTEL_ZORGKANTOOR','VERWIJDERD_AFSTEL_ZORGKANTOOR',
    'NIEUW_VERZOEK_ZORGKANTOOR','NIEUW_VERZOEKAANBIEDER_AANBIEDER',
  ]);
  const CIZ_IR_EVENTS = new Set([
    'NIEUWE_INDICATIE_ZORGKANTOOR', 'VERVALLEN_INDICATIE_ZORGKANTOOR',
  ]);
  const systeemrolcode = CIZ_IR_EVENTS.has(payload.eventType)
    ? 'NOTIFICATIE_INDICATIE'
    : LR_EVENTS.has(payload.eventType)
    ? 'NOTIFICATIE_LEVERING'
    : 'NOTIFICATIE_BEMIDDELING';

  const gegevensdienstId = `${virtueleZaAgb}_NOTIFICATIE_TST`;
  const adresboekUrl = `${ctx.adresboekUrl}/services/${encodeURIComponent(gegevensdienstId)}/endpoint/${systeemrolcode}`;
  const abResp = await fetchClient.get(adresboekUrl, { timeout: 5000 });
  const abEntry = abResp.data;
  const notificatieEndpoint = abEntry.resourceEndpointuri;
  const authorizationEndpoint = abEntry.authorizationEndpointuri;
  const tokenEndpoint = abEntry.tokenEndpointuri;
  // ITEM-0165 — extra adresboek-record voor de referentie-UI (weergavenaam,
  // description). Deze velden zitten niet in de /endpoint/-response, dus doen
  // we een tweede lookup op /services/:id. Bij fout: fallback op leeg.
  let adresRecordExtra = null;
  try {
    const volledigResp = await fetchClient.get(`${ctx.adresboekUrl}/services/${encodeURIComponent(gegevensdienstId)}`, { timeout: 5000 });
    const rec = volledigResp.data || {};
    adresRecordExtra = {
      weergavenaam: rec.weergavenaam || null,
      description: rec.description || null,
    };
  } catch (_) {
    adresRecordExtra = { weergavenaam: null, description: null };
  }

  const scope = 'organisaties/zorgaanbieder/notificaties/notificatie:create';
  const tokenBody = {
    grant_type: 'client_credentials',
    scope,
    audience: notificatieEndpoint,
    access_token: { sub: `uzovi:${payload.afzenderID}` },
  };
  const tokenResp = await fetchClient.post(tokenEndpoint, tokenBody, {
    headers: { 'Content-Type': 'application/json', 'x-client-id': 'flow-test-engine' },
    timeout: 5000,
  });
  const accessToken = tokenResp.data?.access_token || tokenResp.data?.token;
  if (!accessToken) throw new Error('Token-aanvraag leverde geen access_token op');

  const mutation = `mutation zendNotificatie(
    $afzenderID: String!
    $afzenderIDType: IDTypeEnum!
    $eventType: String!
    $ontvangerID: String!
    $ontvangerIDType: IDTypeEnum!
    $timestamp: DateTime!
    $subjectList: [SubjectEntityInput!]!
  ) {
    zendNotificatie(
      notificatieInput: {
        afzenderID: $afzenderID
        afzenderIDType: $afzenderIDType
        eventType: $eventType
        ontvangerID: $ontvangerID
        ontvangerIDType: $ontvangerIDType
        timestamp: $timestamp
        subjectList: $subjectList
      }
    ) { notificatieID }
  }`;
  const variables = {
    afzenderID:     payload.afzenderID,
    afzenderIDType: payload.afzenderIDType,
    ontvangerID:    payload.ontvangerID,
    ontvangerIDType: payload.ontvangerIDType,
    eventType:      payload.eventType,
    timestamp:      payload.timestamp,
    subjectList:    payload.subjectList,
  };

  // ITEM-0167 — RFC0022a §3.1.2: elk verzoek naar een andere dienst binnen
  // het netwerkmodel krijgt X-B3-TraceId + X-B3-SpanId. Hergebruikt
  // `nieuweTracingHeaders` uit raadpleger.js, zodat de notificatie-aanroep
  // op gelijke voet staat met de register-raadplegingen van de engine.
  const tracingHeaders = nieuweTracingHeaders();
  const requestHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`,
    ...tracingHeaders,
  };
  const pepResp = await fetchClient.post(authorizationEndpoint, { query: mutation, variables }, {
    headers: requestHeaders,
    validateStatus: () => true,
    timeout: 10000,
  });

  return {
    httpStatus: pepResp.status,
    ackBody:    pepResp.data,
    // ITEM-0165 — request bevat nu ook de verzonden headers en de query,
    // zodat de referentie-UI de volledige HTTP-call kan tonen.
    request:    { url: authorizationEndpoint, variables, headers: requestHeaders, query: mutation },
    // ITEM-0165 — adresboek uitgebreid met de weergave-velden voor de
    // referentie-UI (weergavenaam, description) en het tokenEndpoint.
    adresboek:  {
      gegevensdienstId,
      notificatieEndpoint,
      authorizationEndpoint,
      tokenEndpoint,
      systeemrolcode,
      weergavenaam: adresRecordExtra ? adresRecordExtra.weergavenaam : null,
      description:  adresRecordExtra ? adresRecordExtra.description  : null,
    },
    tokenBody,
    // ITEM-0165 AC-E1 — additief: raw JWT-string (het access_token dat bij
    // de sandbox auth-server is opgehaald). Voor de referentie-UI zodat de
    // Token-sectie op de notificatiestap de ontlede claims + ruwe JWT kan
    // tonen. Sandbox-only, ~5 s TTL, fictieve subjecten. Zie AC-C-doc voor
    // volledige onderbouwing van de sandbox-versoepeling van ITEM-0137.
    accessToken,
  };
}

// Gefaked-modus trigger: direct POST naar het interne ontvanger-endpoint.
async function triggerGefaked({ flow, payload, ctx }) {
  const fetchClient = ctx.httpClient || require('../fetch-client');
  const url = `${ctx.devPortalUrl}/api/flowtest/ontvang-notificatie`;
  const resp = await fetchClient.post(url, payload, {
    headers: { 'Content-Type': 'application/json' },
    validateStatus: () => true,
    timeout: 5000,
  });
  return {
    httpStatus: resp.status,
    ackBody:    resp.data,
    request:    { url, payload },
    modus:      'gefaked',
  };
}

// ────────────────────────────────────────────────────────────────
// ITEM-0078 Fase E — triggerDirectNaarLeverancier
//
// Opvang-modus test-variant: notificatie DIRECT naar het leverancier-
// endpoint, ZONDER token en ZONDER PEP-tussenkomst. Uitsluitend
// bedoeld voor test-doeleinden waar de leverancier zijn ontvanger-
// robuustheid wil testen buiten de autorisatieketen om. Adresboek-
// lookup blijft nodig om het endpoint van deze specifieke leverancier
// te vinden ({AGB}_NOTIFICATIE_TST + systeemrolcode
// NOTIFICATIE_BEMIDDELING conform FLOW-ZA-01).
//
// Verschil met triggerEchtEnd2End:
//   - GEEN token-aanvraag bij auth-server
//   - GEEN POST naar PEP `/notificatie`
//   - GEEN Authorization-header op de request
//   - WEL zelfde payload-vorm (spec-conforme GraphQL zendNotificatie)
//     zodat de leverancier zijn ontvanger op de spec kan testen
//
// De aanroeper (server.js) discrimineert via ctx.notificatieModus.
// ────────────────────────────────────────────────────────────────
async function triggerDirectNaarLeverancier({ flow, payload, ctx }) {
  const fetchClient = ctx.httpClient || require('../fetch-client');
  const virtueleZaAgb = payload.ontvangerID;

  // Adresboek-lookup: identiek aan triggerEchtEnd2End (systeemrolcode-
  // detectie via event-type). We halen alleen resourceEndpointuri op —
  // authorization- en tokenEndpoint negeren we omdat we PEP overslaan.
  const LR_EVENTS = new Set([
    'NIEUWE_LEVERINGPERIODE_ZORGKANTOOR','GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR','VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR',
    'NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR','GEWIJZIGDE_BEHANDELINGPERIODE_ZORGKANTOOR','VERWIJDERDE_BEHANDELINGPERIODE_ZORGKANTOOR',
    'NIEUWE_UITSTELPERIODE_ZORGKANTOOR','GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR','VERWIJDERDE_UITSTELPERIODE_ZORGKANTOOR',
    'NIEUW_AFSTEL_ZORGKANTOOR','GEWIJZIGD_AFSTEL_ZORGKANTOOR','VERWIJDERD_AFSTEL_ZORGKANTOOR',
    'NIEUW_VERZOEK_ZORGKANTOOR','NIEUW_VERZOEKAANBIEDER_AANBIEDER',
  ]);
  const CIZ_IR_EVENTS = new Set([
    'NIEUWE_INDICATIE_ZORGKANTOOR', 'VERVALLEN_INDICATIE_ZORGKANTOOR',
  ]);
  const systeemrolcode = CIZ_IR_EVENTS.has(payload.eventType)
    ? 'NOTIFICATIE_INDICATIE'
    : LR_EVENTS.has(payload.eventType)
    ? 'NOTIFICATIE_LEVERING'
    : 'NOTIFICATIE_BEMIDDELING';

  const gegevensdienstId = `${virtueleZaAgb}_NOTIFICATIE_TST`;
  const adresboekUrl = `${ctx.adresboekUrl}/services/${encodeURIComponent(gegevensdienstId)}/endpoint/${systeemrolcode}`;
  const abResp = await fetchClient.get(adresboekUrl, { timeout: 5000 });
  const notificatieEndpoint = abResp.data?.resourceEndpointuri;
  if (!notificatieEndpoint) {
    throw new Error(`Adresboek-lookup leverde geen resourceEndpointuri voor ${gegevensdienstId}`);
  }

  // Spec-conforme GraphQL zendNotificatie-mutation, IDENTIEK aan de
  // triggerEchtEnd2End-variant zodat de leverancier zijn ontvanger op
  // dezelfde payload-vorm kan testen. Enige verschil: geen Auth-header.
  const mutation = `mutation zendNotificatie(
    $afzenderID: String!
    $afzenderIDType: IDTypeEnum!
    $eventType: String!
    $ontvangerID: String!
    $ontvangerIDType: IDTypeEnum!
    $timestamp: DateTime!
    $subjectList: [SubjectEntityInput!]!
  ) {
    zendNotificatie(
      notificatieInput: {
        afzenderID: $afzenderID
        afzenderIDType: $afzenderIDType
        eventType: $eventType
        ontvangerID: $ontvangerID
        ontvangerIDType: $ontvangerIDType
        timestamp: $timestamp
        subjectList: $subjectList
      }
    ) { notificatieID }
  }`;
  const variables = {
    afzenderID:     payload.afzenderID,
    afzenderIDType: payload.afzenderIDType,
    ontvangerID:    payload.ontvangerID,
    ontvangerIDType: payload.ontvangerIDType,
    eventType:      payload.eventType,
    timestamp:      payload.timestamp,
    subjectList:    payload.subjectList,
  };

  // DIRECTE POST naar leverancier-endpoint — geen Authorization-header.
  const resp = await fetchClient.post(notificatieEndpoint, { query: mutation, variables }, {
    headers: {
      'Content-Type': 'application/json',
      // Bewust GEEN Authorization-header — dat is het onderscheid met
      // triggerEchtEnd2End en de kern-invariant van deze test-modus.
    },
    validateStatus: () => true,
    timeout: 10000,
  });

  return {
    httpStatus: resp.status,
    ackBody:    resp.data,
    request:    { url: notificatieEndpoint, variables },
    adresboek:  { gegevensdienstId, notificatieEndpoint },
    modus:      'direct',
  };
}

async function trigger({ flow, payload, ctx }) {
  if (ctx.mode === 'gefaked') return triggerGefaked({ flow, payload, ctx });
  // ITEM-0078 Fase E — opt-in direct-modus voor opvang-runs.
  // ctx.notificatieModus is 'via-pep' (default) of 'direct'. Alleen 'direct'
  // wisselt naar triggerDirectNaarLeverancier; ontbrekende of onbekende
  // waarden vallen terug op het bestaande gedrag (triggerEchtEnd2End).
  if (ctx.notificatieModus === 'direct') return triggerDirectNaarLeverancier({ flow, payload, ctx });
  return triggerEchtEnd2End({ flow, payload, ctx });
}

module.exports = {
  bouwTriggerPayload,
  bouwTriggerPayloadVoorAtoom,
  triggerEchtEnd2End,
  triggerGefaked,
  triggerDirectNaarLeverancier,
  trigger,
};
