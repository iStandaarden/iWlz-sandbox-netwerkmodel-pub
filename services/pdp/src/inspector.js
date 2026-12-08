'use strict';
/**
 * inspector.js — Fire-and-forget event emitter naar de Architectuur Inspector
 * Identiek patroon aan pep/src/inspector.js — nooit blokkerend, gooit nooit.
 */

const http  = require('http');
const https = require('https');

const INSPECTOR_URL    = process.env.INSPECTOR_URL    || '';
const INSPECTOR_SECRET = process.env.INSPECTOR_SECRET || '';

const ENABLED = Boolean(INSPECTOR_URL);

/**
 * Emit een inspector event. Altijd void — gooit nooit.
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
        'Content-Type':      'application/json',
        'Content-Length':    Buffer.byteLength(payload),
        'X-Inspector-Secret': INSPECTOR_SECRET,
      },
      timeout: 500,
    };
    const req = lib.request(options);
    req.on('error',   () => {});
    req.on('timeout', () => { req.destroy(); });
    req.write(payload);
    req.end();
  } catch {
    // URL-parse fout of andere sync fout — stil negeren
  }
}

module.exports = { emitInspector };
