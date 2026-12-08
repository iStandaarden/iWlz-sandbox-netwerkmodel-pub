'use strict';
/**
 * tracing.js — RFC0022a Tracelogging via OpenTelemetry SDK
 *
 * Regels (RFC0022a §Fase 1):
 *   - X-B3-TraceId:  32 hex-tekens lowercase, niet alleen nullen
 *   - X-B3-SpanId:   16 hex-tekens lowercase, niet alleen nullen
 *   - TraceId wordt doorgegeven aan alle downstream services
 *   - Per verwerkingsstap een nieuwe SpanId genereren
 *   - Bij ontbrekende of ongeldige TraceId: nieuwe genereren, niet afwijzen
 *
 * Fallback: als @opentelemetry/api geen actieve span heeft (bv. geen
 * tracer provider geconfigureerd), genereren we cryptografisch willekeurige
 * hex-waarden conform de specificatie.
 */

const { trace, context } = require('@opentelemetry/api');
const crypto = require('crypto');

/**
 * Genereert een geldig TraceId (32 hex, niet-nul).
 */
function generateTraceId() {
  let id;
  do { id = crypto.randomBytes(16).toString('hex'); }
  while (/^0+$/.test(id));
  return id;
}

/**
 * Genereert een geldig SpanId (16 hex, niet-nul).
 */
function generateSpanId() {
  let id;
  do { id = crypto.randomBytes(8).toString('hex'); }
  while (/^0+$/.test(id));
  return id;
}

/**
 * Valideert een TraceId of SpanId string.
 * @param {string} id
 * @param {number} expectedLength  32 voor TraceId, 16 voor SpanId
 */
function isValidId(id, expectedLength) {
  if (!id || typeof id !== 'string') return false;
  if (id.length !== expectedLength) return false;
  if (!/^[0-9a-f]+$/i.test(id)) return false;
  if (/^0+$/.test(id)) return false;
  return true;
}

/**
 * Leest TraceId en SpanId uit de actieve OpenTelemetry span.
 * Als er geen actieve span is, valt het terug op crypto.randomBytes.
 */
function getOrCreateTraceContext(incomingTraceId = null) {
  // Probeer actieve OTel span
  const activeSpan = trace.getActiveSpan();
  if (activeSpan) {
    const ctx = activeSpan.spanContext();
    return {
      traceId: ctx.traceId,
      spanId:  ctx.spanId,
      source:  'otel',
    };
  }

  // Conform RFC0022a §3.1.1: OpenTelemetry SDK verplicht — geen crypto fallback
  // Inkomende TraceId overnemen indien geldig (§3.1.5), anders fout gooien
  if (isValidId(incomingTraceId, 32)) {
    return {
      traceId: incomingTraceId.toLowerCase(),
      spanId:  generateSpanId(),
      source:  'incoming',
    };
  }

  throw new Error(
    'RFC0022a §3.1.1: geen actieve OpenTelemetry span en geen geldige inkomende TraceId. ' +
    'Configureer een OpenTelemetry TracerProvider of geef een geldige X-B3-TraceId mee.'
  );
}

/**
 * Middleware: extraheer of genereer X-B3-TraceId en X-B3-SpanId.
 * Voegt req.trace toe en stelt response-headers in.
 */
function tracingMiddleware(req, res, next) {
  // §3.1.5: bij ontbrekende of ongeldige inkomende TraceId → nieuwe genereren
  // De middleware is het entry point van een nieuwe keten (§3.1.6)
  const incoming = req.headers['x-b3-traceid'] || null;
  let traceId, spanId;
  try {
    const ctx = getOrCreateTraceContext(incoming);
    traceId = ctx.traceId;
    spanId  = ctx.spanId;
  } catch (_) {
    // Geen geldige inkomende TraceId en geen OTel span → nieuwe trace starten
    traceId = generateTraceId();
    spanId  = generateSpanId();
  }

  req.trace = { traceId, spanId };

  // Stuur trace headers terug zodat callers kunnen volgen
  res.setHeader('X-B3-TraceId', traceId);
  res.setHeader('X-B3-SpanId',  spanId);

  next();
}

/**
 * Geeft headers terug om door te sturen naar downstream services.
 * Genereert een nieuwe SpanId voor elke downstream-stap.
 *
 * @param {string} traceId          — X-B3-TraceId van het inkomende request
 * @param {string} [sourceComponent] — optioneel; wanneer truthy wordt
 *                                     `X-Source-Component: <sourceComponent>`
 *                                     toegevoegd (ITEM-0058 Fase B).
 */
function downstreamTraceHeaders(traceId, sourceComponent) {
  const headers = {
    'X-B3-TraceId': traceId,
    'X-B3-SpanId':  generateSpanId(),
    'X-B3-Sampled': '1',
  };
  if (sourceComponent) {
    headers['X-Source-Component'] = sourceComponent;
  }
  return headers;
}

module.exports = {
  tracingMiddleware,
  downstreamTraceHeaders,
  generateTraceId,
  generateSpanId,
  isValidId,
};
