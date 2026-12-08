// ═══════════════════════════════════════════════════════════════════
// notificatie-ontvanger.js — Virtuele-ZA notificatie-endpoint (ITEM-0073 AC-6)
// ───────────────────────────────────────────────────────────────────
// De flow-test-engine simuleert de zorgaanbieder-afnemer. Dit betekent
// dat we in het adresboek een virtuele ZA (AGB 09090001, Dennenrust)
// registreren wiens notificatie-endpoint terugkomt op DIT developer-
// portaal. Deze module levert die Express-route.
//
// Route: POST /api/flowtest/ontvang-notificatie
//   - Legt payload en headers vast in een per-flow-run correlation-map
//     (gecorreleerd op `subjectList[].recordID` — de sleutel die zowel
//     de trigger als de raadpleging deelt).
//   - Antwoordt met HTTP 200 (ack) en een minimale ack-body.
//   - Bewaart óók een globale ring-buffer (laatste 100 notificaties) als
//     inspectie-vangnet voor niet-gekoppelde payloads (bv. late arrivals
//     na tijdvenster of test-payloads uit de ZA-portaal-tests).
//
// AC-6 stelt dat de engine deze route zelf registreert via engine.mount(app);
// de scheiding tussen "registreren" en "buffer beheren" is bewust — de
// runner leest de buffer via `wachtOpNotificatie(recordID, tijdvensterMs)`.
//
// Merk op: de notificatie-flow tussen bronhouder en virtuele ZA is een
// echte HTTP POST via PEP `/notificatie`. De PEP-notificatie-flow verwacht
// dat de ontvanger de mutation `zendNotificatie(notificatieInput)` als
// GraphQL POST ontvangt (RFC0008 §3.5). Deze handler ondersteunt beide
// aanroepvormen:
//   (a) directe REST-POST (gefaked-modus, geen PEP): body = notificatie
//   (b) GraphQL POST via PEP: body = { query, variables } met
//       zendNotificatie(notificatieInput: {...}). We extraheren dan
//       notificatieInput uit variables.notificatieInput of variables
//       (flat).
// ═══════════════════════════════════════════════════════════════════

'use strict';

// Correlatie-map: recordID → [{ payload, headers, ontvangenAt }]. Meerdere
// notificaties op hetzelfde recordID zijn mogelijk (gewijzigd + verwijderd
// binnen één test); vandaar de array.
const perRecord = new Map();
// Ring-buffer voor debug-inspectie.
const ringBuffer = [];
const RING_LIMIET = 100;

function normaliseerHeaders(reqHeaders) {
  const out = {};
  for (const [k, v] of Object.entries(reqHeaders || {})) {
    out[String(k).toLowerCase()] = v;
  }
  return out;
}

// Extract notificatie uit de request-body. Ondersteunt (a) directe REST-
// vorm (gefaked-modus) en (b) GraphQL-POST met zendNotificatie-mutation
// (echte flow via PEP `/notificatie`).
function parseNotificatiePayload(body) {
  if (!body || typeof body !== 'object') return null;
  // (b) GraphQL POST vorm
  if (body.query && typeof body.query === 'string' && /zendNotificatie/.test(body.query)) {
    const vars = body.variables || {};
    // GraphQL kan zowel `variables.notificatieInput = {...}` als een flat
    // vorm (`variables.afzenderID`, ...) presenteren. De sandbox-server
    // (developer-portaal /api/notificatie/simuleer) gebruikt flat.
    if (vars.notificatieInput && typeof vars.notificatieInput === 'object') {
      return vars.notificatieInput;
    }
    return vars;
  }
  // (a) direct
  if (body.eventType || body.subjectList) return body;
  return null;
}

function eersteRecordId(payload) {
  const sl = payload?.subjectList;
  if (Array.isArray(sl) && sl[0] && typeof sl[0].recordID === 'string') return sl[0].recordID;
  return null;
}

function bewaar(payload, headers) {
  const ontvangenAt = Date.now();
  const entry = { payload, headers, ontvangenAt };
  ringBuffer.push(entry);
  if (ringBuffer.length > RING_LIMIET) ringBuffer.shift();
  const rid = eersteRecordId(payload);
  if (rid) {
    if (!perRecord.has(rid)) perRecord.set(rid, []);
    perRecord.get(rid).push(entry);
  }
  return entry;
}

// Wacht tot een notificatie op recordID binnenkomt, of geef null terug bij
// timeout. Poll met interval — kleiner interval = snellere respons in
// unit-tests, maar meer CPU-druk in productie. 25 ms is een goed
// compromis voor sandbox-doeleinden.
function wachtOpNotificatie(recordId, tijdvensterMs = 5000, pollMs = 25) {
  return new Promise(resolve => {
    const einde = Date.now() + tijdvensterMs;
    const timer = setInterval(() => {
      const lijst = perRecord.get(recordId);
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
  perRecord.clear();
  ringBuffer.length = 0;
}

function inspectRingBuffer() {
  return ringBuffer.slice();
}

// Express-handler. Antwoord = HTTP 200 + notificatieID zodat de PEP-
// forwarder (zendNotificatie-mutation-antwoord) het als GraphQL-response
// kan lezen; in gefaked-directe modus is dat OK-ballast.
function handler(req, res) {
  const payload = parseNotificatiePayload(req.body);
  const headers = normaliseerHeaders(req.headers);
  if (!payload) {
    return res.status(400).json({
      errors: [{ message: 'Onherkenbare payload — verwacht notificatieInput of GraphQL zendNotificatie' }],
    });
  }
  const entry = bewaar(payload, headers);
  // AC-9: HTTP 200 = ack. We geven bewust een GraphQL-vorm terug zodat
  // beide aanroepvormen (REST en GraphQL POST via PEP) een consistente
  // ack krijgen.
  return res.status(200).json({
    data: {
      zendNotificatie: {
        notificatieID: `flowtest-${entry.ontvangenAt}`,
      },
    },
  });
}

// Mount op een Express-app.
// Overzicht voor inspectie (bijv. scripts/ketencontrole.js): nieuwste
// eerst, zonder headers en volledige payload (geen tokens naar buiten).
function overzicht() {
  return ringBuffer.slice().reverse().map(({ payload, headers, ontvangenAt }) => ({
    ontvangenAt:  new Date(ontvangenAt).toISOString(),
    eventType:    payload?.eventType || null,
    afzender:     [payload?.afzenderIDType, payload?.afzenderID].filter(Boolean).join(' ') || null,
    ontvanger:    [payload?.ontvangerIDType, payload?.ontvangerID].filter(Boolean).join(' ') || null,
    recordID:     eersteRecordId(payload),
    traceId:      headers?.['x-b3-traceid'] || null,
  }));
}

function mount(app, pad = '/api/flowtest/ontvang-notificatie') {
  app.post(pad, handler);
  app.get('/api/flowtest/ontvangen-notificaties', (_req, res) => res.json(overzicht()));
  return { pad, handler };
}

module.exports = {
  mount,
  handler,
  wachtOpNotificatie,
  resetBuffer,
  inspectRingBuffer,
  overzicht,
  parseNotificatiePayload,
  eersteRecordId,
  bewaar,
};
