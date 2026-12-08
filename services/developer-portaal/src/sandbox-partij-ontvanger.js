'use strict';
// ═══════════════════════════════════════════════════════════════════
// sandbox-partij-ontvanger.js — notificaties voor partijen die de
// sandbox zelf speelt (zorgkantoren en CIZ)
// ───────────────────────────────────────────────────────────────────
// Vroeger ontvingen het zorgkantoor-portaal en het CIZ-portaal deze
// notificaties. Die portalen zijn vervangen door "Bronhouder spelen";
// de adresboek-records {UZOVI}_NOTIFICATIE_TST en CIZ_NOTIFICATIE_TST
// wijzen nu hierheen. Elke notificatie (REST of GraphQL zendNotificatie)
// wordt bevestigd en bewaard, zodat de pagina kan tonen wat het
// zorgkantoor of het CIZ ontving.
//
// Bewust zonder eventType-whitelist: de registers bepalen welke
// notificaties ze sturen; dit is alleen het ontvangende eind.
// ═══════════════════════════════════════════════════════════════════

const MAX = 200;
const ontvangen = [];

function parse(body) {
  if (!body || typeof body !== 'object') return null;
  const v = body.variables || {};
  // Afsprakenstelsel §3.6.2: variables zijn een plat object (eventType,
  // afzenderID, ...). Oudere/REST-vormen: notificatieInput of het body zelf.
  if (v.eventType) return v;
  return v.notificatieInput || v.input || body.notificatieInput || (body.eventType ? body : null);
}

function handler(req, res) {
  const n = parse(req.body);
  if (!n || !n.eventType) {
    return res.status(400).json({ errors: [{ message: 'Geen notificatie herkend (verwacht zendNotificatie met eventType)' }] });
  }
  const entry = {
    ontvangenAt:  new Date().toISOString(),
    eventType:    n.eventType,
    afzender:     `${n.afzenderIDType || '?'} ${n.afzenderID || '?'}`,
    ontvanger:    `${n.ontvangerIDType || '?'} ${n.ontvangerID || '?'}`,
    recordID:     (n.subjectList && n.subjectList[0] && n.subjectList[0].recordID) || null,
    traceId:      req.headers['x-b3-traceid'] || null,
  };
  ontvangen.push(entry);
  if (ontvangen.length > MAX) ontvangen.shift();
  return res.json({ data: { zendNotificatie: { notificatieID: `sandbox-${Date.now()}` } } });
}

function lijst() {
  return ontvangen.slice().reverse();
}

function reset() {
  ontvangen.length = 0;
}

function mount(app, pad = '/api/sandbox-partij/notificatie') {
  app.post(pad, handler);
  app.get('/api/sandbox-partij/notificaties', (req, res) => res.json(lijst()));
  return { pad };
}

module.exports = { mount, handler, lijst, reset, parse };
