// ═══════════════════════════════════════════════════════════════════
// bronhouder-ontvanger.js — Sandbox-ontvanger voor bronhouder-spoor (ITEM-0086 Fase A)
// ───────────────────────────────────────────────────────────────────
// Richting B (leverancier is LR-bronhouder). De leverancier verzendt
// een notificatie naar dit endpoint; de sandbox valideert spec-conform
// en buffert per AGB voor pickup door de bronhouder-runner (Fase C).
//
// Route: POST /api/bronhouder/ontvang-notificatie
//   - Ontvangt zowel directe REST-POST als GraphQL POST (zendNotificatie-
//     mutation via PEP). Beide vormen worden gepareerd analoog aan
//     flow-test-engine/notificatie-ontvanger.js (patroon-hergebruik).
//   - Valideert spec-conform (IDTypeEnum, subjectList, recordID-vorm).
//   - Bij geldig: HTTP 200 + GraphQL-vorm ack; entry in buffer per AGB
//     + per recordID.
//   - Bij ongeldig: HTTP 400 met leesbare reden (welk veld ontbreekt,
//     welk formaat werd verwacht).
//
// Onderscheid met /api/flowtest/ontvang-notificatie (bestaand):
//   - Bestaand: RICHTING A — sandbox stuurt notificatie naar virtuele-ZA;
//     virtuele-ZA is developer-portaal.
//   - Nieuw:    RICHTING B — leverancier (echte externe ZA) stuurt naar
//     de sandbox; sandbox speelt de ontvangende ZA.
//
// Spec-verankering:
//   - iwlz-specs/leveringsregister-1/graphql/notificaties/
//     NIEUW_VERZOEKAANBIEDER_AANBIEDER.md
//     (thin-slice: één notificatietype)
//   - iwlz-specs/generiek/schema.md — netwerkpunt.graphql IDTypeEnum:
//     `AGB` (NIET `AGBCODE`; notificatie-MDs zijn voorbeeld-data, niet
//     normatief; PO+QA-refinement bevestigd)
//
// LEAN-conformiteit: additief. Geen wijziging in PEP, adresboek-service,
// registers of portalen (ITEM-0086 AC-21/22).
// ═══════════════════════════════════════════════════════════════════

'use strict';

// Whitelist eventTypes. Bevat het thin-slice-event (ITEM-0086, richting
// bronhouder-spoor S7) én alle 13 ZORGKANTOOR-events (ITEM-0087, S7/S8/S9
// bronhouder-spoor uitrol). LET OP: dit is de sandbox-validatielaag; de
// spec-hiërarchie (netwerkpunt.graphql + notificatie-MDs) blijft leidend
// voor de eventType-catalogus.
const TOEGESTAAN_EVENTTYPE = new Set([
  // S7 ZA → ZA (ITEM-0086) — verzoekaanbieder-aanbieder.
  'NIEUW_VERZOEKAANBIEDER_AANBIEDER',
  // S7 completering ZA → ZK (ITEM-0087, NIEUW_VERZOEK).
  'NIEUW_VERZOEK_ZORGKANTOOR',
  // S8 · Leveringperiodes (start + stop + mutatie).
  'NIEUWE_LEVERINGPERIODE_ZORGKANTOOR',
  'GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR',
  'VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR',
  // S9 · Behandelingperiodes.
  'NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR',
  'GEWIJZIGDE_BEHANDELINGPERIODE_ZORGKANTOOR',
  'VERWIJDERDE_BEHANDELINGPERIODE_ZORGKANTOOR',
  // S9 · Uitstelperiodes.
  'NIEUWE_UITSTELPERIODE_ZORGKANTOOR',
  'GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR',
  'VERWIJDERDE_UITSTELPERIODE_ZORGKANTOOR',
  // S9 · Afstellen.
  'NIEUW_AFSTEL_ZORGKANTOOR',
  'GEWIJZIGD_AFSTEL_ZORGKANTOOR',
  'VERWIJDERD_AFSTEL_ZORGKANTOOR',
]);

// Per-eventType configuratie: verwachte subject/recordID-prefix en
// IDType-waarden voor afzender/ontvanger. Ligt in dezelfde module als de
// validator zodat de spec-verwijzing per event op één plek staat en de
// code-reviewer één bron heeft om te controleren.
//
// Alle ZORGKANTOOR-eventtypes: `afzenderIDType: 'AGB'` (IDTypeEnum uit
// netwerkpunt.graphql; notificatie-MDs tonen `AGBCODE` maar zijn voorbeeld-
// data, niet normatief — bevestigd in QA-refinement ITEM-0087), en
// `ontvangerIDType: 'UZOVI'`. Subject-prefix voor alle ZORGKANTOOR-types is
// `Levering/{bemiddelingspecificatieID}` per spec-MD.
const EVENT_CONFIG = {
  // ─── ITEM-0086 · richting ZA → ZA (thin-slice bronhouder-spoor) ────
  'NIEUW_VERZOEKAANBIEDER_AANBIEDER': {
    // Spec-tabel NIEUW_VERZOEKAANBIEDER_AANBIEDER.md:
    //   subject:  "Verzoek/{VerzoekID}"
    //   recordID: "VerzoekAanbieder/{verzoekAanbiederID}"
    subjectPrefix:  'Verzoek/',
    recordIdPrefix: 'VerzoekAanbieder/',
    // Netwerkpunt.graphql IDTypeEnum leidend (spec-hiërarchie 1):
    afzenderIDType: 'AGB',
    ontvangerIDType: 'AGB',
  },

  // ─── ITEM-0087 · richting ZA → ZK — alle 13 ZORGKANTOOR-eventtypes ─
  // Spec-bron: iwlz-specs/leveringsregister-1/graphql/notificaties/
  //            *_ZORGKANTOOR.md. Elk MD toont afzenderIDType=AGBCODE
  //            (voorbeeld-data) en ontvangerIDType=UZOVI. IDTypeEnum uit
  //            netwerkpunt.graphql erkent `AGB`, niet `AGBCODE` — zie
  //            QA-refinement §2. Subject = `Levering/{bemiddelingspecID}`.

  // ── S7-completering: verzoek (raadplegend, QLR-0004-ZK) ────────────
  'NIEUW_VERZOEK_ZORGKANTOOR': {
    subjectPrefix:  'Levering/',
    recordIdPrefix: 'Verzoek/',
    afzenderIDType: 'AGB',
    ontvangerIDType: 'UZOVI',
  },

  // ── S8/S9 leveringperiodes: NIEUW + GEWIJZIGD (raadplegend) + VERWIJDERD (informerend) ──
  'NIEUWE_LEVERINGPERIODE_ZORGKANTOOR': {
    subjectPrefix:  'Levering/',
    recordIdPrefix: 'Leveringperiode/',
    afzenderIDType: 'AGB',
    ontvangerIDType: 'UZOVI',
  },
  'GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR': {
    subjectPrefix:  'Levering/',
    recordIdPrefix: 'Leveringperiode/',
    afzenderIDType: 'AGB',
    ontvangerIDType: 'UZOVI',
  },
  'VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR': {
    subjectPrefix:  'Levering/',
    recordIdPrefix: 'Leveringperiode/',
    afzenderIDType: 'AGB',
    ontvangerIDType: 'UZOVI',
  },

  // ── S9 behandelingperiodes ────────────────────────────────────────
  'NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR': {
    subjectPrefix:  'Levering/',
    recordIdPrefix: 'Behandelingperiode/',
    afzenderIDType: 'AGB',
    ontvangerIDType: 'UZOVI',
  },
  'GEWIJZIGDE_BEHANDELINGPERIODE_ZORGKANTOOR': {
    subjectPrefix:  'Levering/',
    recordIdPrefix: 'Behandelingperiode/',
    afzenderIDType: 'AGB',
    ontvangerIDType: 'UZOVI',
  },
  'VERWIJDERDE_BEHANDELINGPERIODE_ZORGKANTOOR': {
    subjectPrefix:  'Levering/',
    recordIdPrefix: 'Behandelingperiode/',
    afzenderIDType: 'AGB',
    ontvangerIDType: 'UZOVI',
  },

  // ── S9 uitstelperiodes ────────────────────────────────────────────
  'NIEUWE_UITSTELPERIODE_ZORGKANTOOR': {
    subjectPrefix:  'Levering/',
    recordIdPrefix: 'Uitstelperiode/',
    afzenderIDType: 'AGB',
    ontvangerIDType: 'UZOVI',
  },
  'GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR': {
    subjectPrefix:  'Levering/',
    recordIdPrefix: 'Uitstelperiode/',
    afzenderIDType: 'AGB',
    ontvangerIDType: 'UZOVI',
  },
  'VERWIJDERDE_UITSTELPERIODE_ZORGKANTOOR': {
    subjectPrefix:  'Levering/',
    recordIdPrefix: 'Uitstelperiode/',
    afzenderIDType: 'AGB',
    ontvangerIDType: 'UZOVI',
  },

  // ── S9 afstel ─────────────────────────────────────────────────────
  'NIEUW_AFSTEL_ZORGKANTOOR': {
    subjectPrefix:  'Levering/',
    recordIdPrefix: 'Afstel/',
    afzenderIDType: 'AGB',
    ontvangerIDType: 'UZOVI',
  },
  'GEWIJZIGD_AFSTEL_ZORGKANTOOR': {
    subjectPrefix:  'Levering/',
    recordIdPrefix: 'Afstel/',
    afzenderIDType: 'AGB',
    ontvangerIDType: 'UZOVI',
  },
  'VERWIJDERD_AFSTEL_ZORGKANTOOR': {
    subjectPrefix:  'Levering/',
    recordIdPrefix: 'Afstel/',
    afzenderIDType: 'AGB',
    ontvangerIDType: 'UZOVI',
  },
};

// Buffer per AGB (afzenderID). Sleutel = AGB-code (string). Waarde = array
// van entries: { payload, headers, ontvangenAt, recordID, eventType }.
// De bronhouder-runner leest via `wachtOpBronhouderNotificatie(agb, ms)`.
const perAgb = new Map();
// Debug ring-buffer (laatste 100 notificaties, incl. afgekeurde).
const ringBuffer = [];
const RING_LIMIET = 100;

function normaliseerHeaders(reqHeaders) {
  const out = {};
  for (const [k, v] of Object.entries(reqHeaders || {})) {
    out[String(k).toLowerCase()] = v;
  }
  return out;
}

// Extract notificatie uit request-body. Ondersteunt (a) directe REST-vorm
// en (b) GraphQL-POST met zendNotificatie-mutation (PEP-forward). Identiek
// aan notificatie-ontvanger.parseNotificatiePayload; herhaald zodat de
// twee endpoints functioneel losstaan (verschillende buffer-modellen).
function parseNotificatiePayload(body) {
  if (!body || typeof body !== 'object') return null;
  if (body.query && typeof body.query === 'string' && /zendNotificatie/.test(body.query)) {
    const vars = body.variables || {};
    // ITEM-0087: netwerkpunt-notificaties.graphql definieert de mutation als
    // `zendNotificatie(input: NotificatieInput!)`. PEP forwardt daardoor
    // `variables.input`. Legacy fixtures (ITEM-0086) gebruiken echter
    // `variables.notificatieInput`. Ondersteun beide zodat de ontvanger
    // spec-conforme leverancier-calls én bestaande tests accepteert.
    if (vars.notificatieInput && typeof vars.notificatieInput === 'object') {
      return vars.notificatieInput;
    }
    if (vars.input && typeof vars.input === 'object' && vars.input.eventType) {
      return vars.input;
    }
    return vars;
  }
  if (body.eventType || body.subjectList) return body;
  return null;
}

function eersteRecordId(payload) {
  const sl = payload?.subjectList;
  if (Array.isArray(sl) && sl[0] && typeof sl[0].recordID === 'string') return sl[0].recordID;
  return null;
}

// Spec-conforme validatie van een geparseerde notificatie-payload. Geeft
// `{ ok: true, eventType, recordID }` of `{ ok: false, reden }` terug.
// LEESBARE reden voor de leverancier (in de HTTP-400 response gerenderd)
// — die krijgt te horen welk veld hij moet fixen.
function valideerPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, reden: 'Payload ontbreekt of is geen object.' };
  }
  const et = payload.eventType;
  if (!et || typeof et !== 'string') {
    return { ok: false, reden: 'Verplicht veld `eventType` ontbreekt.' };
  }
  if (!TOEGESTAAN_EVENTTYPE.has(et)) {
    return {
      ok: false,
      reden: `eventType '${et}' wordt (nog) niet ondersteund door dit ontvangst-endpoint. ` +
             `Thin-slice: alleen ${[...TOEGESTAAN_EVENTTYPE].join(', ')}.`,
    };
  }
  const cfg = EVENT_CONFIG[et];

  if (payload.afzenderIDType !== cfg.afzenderIDType) {
    return {
      ok: false,
      reden: `afzenderIDType MOET '${cfg.afzenderIDType}' zijn (netwerkpunt.graphql IDTypeEnum). ` +
             `Ontvangen: ${JSON.stringify(payload.afzenderIDType)}.`,
    };
  }
  if (!payload.afzenderID || typeof payload.afzenderID !== 'string') {
    return { ok: false, reden: 'Verplicht veld `afzenderID` (string) ontbreekt.' };
  }
  if (payload.ontvangerIDType !== cfg.ontvangerIDType) {
    return {
      ok: false,
      reden: `ontvangerIDType MOET '${cfg.ontvangerIDType}' zijn (netwerkpunt.graphql IDTypeEnum). ` +
             `Ontvangen: ${JSON.stringify(payload.ontvangerIDType)}.`,
    };
  }
  if (!payload.ontvangerID || typeof payload.ontvangerID !== 'string') {
    return { ok: false, reden: 'Verplicht veld `ontvangerID` (string) ontbreekt.' };
  }

  const sl = payload.subjectList;
  if (!Array.isArray(sl) || sl.length === 0) {
    return { ok: false, reden: 'Verplicht veld `subjectList` MOET een niet-lege array zijn.' };
  }
  const eerste = sl[0];
  if (!eerste || typeof eerste !== 'object') {
    return { ok: false, reden: '`subjectList[0]` MOET een object zijn.' };
  }
  if (typeof eerste.subject !== 'string' || !eerste.subject.startsWith(cfg.subjectPrefix)) {
    return {
      ok: false,
      reden: `subjectList[0].subject MOET beginnen met '${cfg.subjectPrefix}'. ` +
             `Ontvangen: ${JSON.stringify(eerste.subject)}.`,
    };
  }
  if (typeof eerste.recordID !== 'string' || !eerste.recordID.startsWith(cfg.recordIdPrefix)) {
    return {
      ok: false,
      reden: `subjectList[0].recordID MOET beginnen met '${cfg.recordIdPrefix}'. ` +
             `Ontvangen: ${JSON.stringify(eerste.recordID)}.`,
    };
  }

  return { ok: true, eventType: et, recordID: eerste.recordID };
}

function bewaar(payload, headers, geldig, reden) {
  const ontvangenAt = Date.now();
  const rid = eersteRecordId(payload);
  // ITEM-0180 — route-detectie via aanwezigheid `claims`-header. De PEP zet
  // die header onvoorwaardelijk op elk doorgestuurd request (proxy.js r43
  // `'claims': claimsHeader`). Een leverancier die rechtstreeks POST'et
  // naar dit endpoint stuurt géén claims-header. Headers zijn hier al
  // lowercase-genormaliseerd via `normaliseerHeaders`, dus de sleutel
  // `claims` is stabiel. Boolean coercion (`!!`) filtert leeg-string en
  // undefined naar false. Spec-anker: RFC0014 §4.1.3 (notificatie via
  // authorizationEndpointuri = PEP).
  const viaPep = !!(headers && headers['claims']);
  const entry = {
    payload, headers, ontvangenAt,
    geldig: !!geldig,
    reden:  geldig ? null : (reden || 'onbekend'),
    recordID:  rid,
    eventType: payload?.eventType || null,
    viaPep,
  };
  ringBuffer.push(entry);
  if (ringBuffer.length > RING_LIMIET) ringBuffer.shift();
  // Alleen geldige notificaties zijn oppikbaar door de runner. Ongeldige
  // blijven inspecteerbaar via `inspectRingBuffer()` (debug-vangnet).
  if (geldig) {
    const agb = payload?.afzenderID;
    if (agb) {
      if (!perAgb.has(agb)) perAgb.set(agb, []);
      perAgb.get(agb).push(entry);
    }
  }
  return entry;
}

// Wacht op een geldige notificatie voor de opgegeven AGB. Geeft de meest
// recente entry terug, of null bij timeout. Poll-interval 25 ms (analoog
// aan notificatie-ontvanger.js).
function wachtOpBronhouderNotificatie(agb, tijdvensterMs = 15000, pollMs = 25) {
  return new Promise(resolve => {
    const einde = Date.now() + tijdvensterMs;
    const timer = setInterval(() => {
      const lijst = perAgb.get(agb);
      if (lijst && lijst.length > 0) {
        clearInterval(timer);
        resolve(lijst[lijst.length - 1]);
        return;
      }
      if (Date.now() >= einde) {
        clearInterval(timer);
        resolve(null);
      }
    }, pollMs);
  });
}

function resetBuffer() {
  perAgb.clear();
  ringBuffer.length = 0;
}

function inspectRingBuffer() {
  return ringBuffer.slice();
}

function handler(req, res) {
  const payload = parseNotificatiePayload(req.body);
  const headers = normaliseerHeaders(req.headers);

  if (!payload) {
    bewaar(payload || {}, headers, false, 'onherkenbare payload');
    return res.status(400).json({
      errors: [{
        message: 'Onherkenbare payload — verwacht `notificatieInput` (REST) ' +
                 'of `{ query: mutation zendNotificatie, variables }` (GraphQL POST).',
      }],
    });
  }

  const val = valideerPayload(payload);
  if (!val.ok) {
    bewaar(payload, headers, false, val.reden);
    return res.status(400).json({
      errors: [{ message: val.reden }],
    });
  }

  const entry = bewaar(payload, headers, true, null);
  // GraphQL-vorm ack (RFC0008 §3.5) zodat beide aanroepvormen consistent
  // een parseable response krijgen.
  return res.status(200).json({
    data: {
      zendNotificatie: {
        notificatieID: `bronhouder-${entry.ontvangenAt}`,
      },
    },
  });
}

// Mount op een Express-app. Pad expliciet mee te geven zodat unit-tests
// een alternatieve mount kunnen forceren (bv. voor conflict-test).
function mount(app, pad = '/api/bronhouder/ontvang-notificatie') {
  app.post(pad, handler);
  return { pad, handler };
}

module.exports = {
  mount,
  handler,
  wachtOpBronhouderNotificatie,
  resetBuffer,
  inspectRingBuffer,
  parseNotificatiePayload,
  valideerPayload,
  eersteRecordId,
  bewaar,
  // Test-hooks
  _internal: {
    TOEGESTAAN_EVENTTYPE,
    EVENT_CONFIG,
    perAgbView: () => new Map(perAgb),  // read-only kopie voor tests
  },
};
