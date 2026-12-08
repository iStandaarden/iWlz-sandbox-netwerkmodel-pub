'use strict';
/**
 * auth-server/src/inspector.js
 *
 * Fire-and-forget event emitter naar de Architectuur Inspector.
 * NOOIT blokkerend — elke fout wordt stilletjes genegeerd.
 * Het productiekoppelvlak merkt niets van deze module.
 *
 * Identiek patroon als pep/src/inspector.js, pdp/src/inspector.js, etc.
 * Vereist INSPECTOR_SECRET in environment — zonder secret weigert het
 * developer-portaal events stilzwijgend.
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
 * @param {string} event.component   — altijd 'auth'
 * @param {string} event.fase        — 'request' | 'response' | 'error'
 * @param {string} event.type        — 'raadpleging' | 'notificatie_ciz' | 'notificatie_br'
 * @param {string} event.stap        — 'ontvangen' | 'token_uitgegeven' | 'geweigerd'
 * @param {object} event.data        — payload specifiek voor de stap
 */
function emitInspector(event) {
  if (!ENABLED) return;

  const payload = JSON.stringify({
    timestamp: new Date().toISOString(),
    ...event,
  });

  try {
    const url     = new URL(INSPECTOR_URL);
    const isHttps = url.protocol === 'https:';
    const lib     = isHttps ? https : http;
    const options = {
      hostname: url.hostname,
      port:     url.port || (isHttps ? 443 : 80),
      path:     url.pathname,
      method:   'POST',
      headers: {
        'Content-Type':       'application/json',
        'Content-Length':     Buffer.byteLength(payload),
        'X-Inspector-Secret': INSPECTOR_SECRET,
      },
      // Korte timeout — inspector mag productie nooit vertragen
      timeout: 500,
    };

    const req = lib.request(options);
    req.on('error',   () => { /* stil negeren */ });
    req.on('timeout', () => { req.destroy(); });
    req.write(payload);
    req.end();
  } catch {
    // URL-parse fout of andere sync fout — stil negeren
  }
}

module.exports = { emitInspector };
