'use strict';
/**
 * inspector.js — Fire-and-forget event emitter naar de Architectuur Inspector
 *
 * Stuurt een event naar het developer-portaal event-collector endpoint.
 * NOOIT blokkerend — elke fout wordt stilletjes genegeerd.
 * Het productiekoppelvlak merkt niets van deze module.
 *
 * Gebruik:
 *   const { emitInspector } = require('./inspector');
 *   emitInspector({ traceId, spanId, component, fase, type, data });
 */

const http  = require('http');
const https = require('https');

const INSPECTOR_URL    = process.env.INSPECTOR_URL    || '';
const INSPECTOR_SECRET = process.env.INSPECTOR_SECRET || '';

// Geen URL geconfigureerd → volledig uitgeschakeld (productie-safe)
const ENABLED = Boolean(INSPECTOR_URL);

/**
 * Emit een inspector event. Altijd void — gooit nooit.
 *
 * @param {object} event
 * @param {string} event.traceId
 * @param {string} event.spanId
 * @param {string} event.component   — 'pep'
 * @param {string} event.fase        — 'request'|'response'|'error'|'stap'
 * @param {string} event.type        — 'raadpleging'|'notificatie_br'|'notificatie_ciz'
 * @param {string} event.stap        — beschrijving van de stap, bijv. 'pdp_beslissing'
 * @param {object} event.data        — payload specifiek voor de stap
 */
function emitInspector(event) {
  if (!ENABLED) return;

  // Stel timestamp in als het ontbreekt
  const payload = JSON.stringify({
    timestamp: new Date().toISOString(),
    ...event,
  });

  try {
    const url      = new URL(INSPECTOR_URL);
    const isHttps  = url.protocol === 'https:';
    const lib      = isHttps ? https : http;
    const options  = {
      hostname: url.hostname,
      port:     url.port || (isHttps ? 443 : 80),
      path:     url.pathname,
      method:   'POST',
      headers: {
        'Content-Type':   'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'X-Inspector-Secret': INSPECTOR_SECRET,
      },
      // Korte timeout — inspector mag productie nooit vertragen
      timeout: 500,
    };

    const req = lib.request(options);
    req.on('error', () => { /* stil negeren */ });
    req.on('timeout', () => { req.destroy(); });
    req.write(payload);
    req.end();
  } catch {
    // URL-parse fout of andere sync fout — stil negeren
  }
}

module.exports = { emitInspector };
