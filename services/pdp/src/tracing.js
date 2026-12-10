'use strict';
/**
 * tracing.js — RFC0022a Tracelogging via OpenTelemetry SDK
 *
 * Regels (RFC0022a §3.1 / Afsprakenstelsel Logging §3):
 *   - X-B3-TraceId:  32 hex-tekens lowercase, niet alleen nullen
 *   - X-B3-SpanId:   16 hex-tekens lowercase, niet alleen nullen
 *   - TraceId en SpanId worden gegenereerd met de OpenTelemetry SDK (§3.1.1)
 *   - TraceId wordt doorgegeven aan alle downstream services
 *   - Per ontvangen request en per downstream-stap een nieuwe SpanId
 *   - Bij ontbrekende of ongeldige TraceId: nieuwe genereren, niet afwijzen
 *
 * Per request start een span van de SDK. Een geldige inkomende X-B3-TraceId
 * wordt de remote parent, zodat de keten één trace blijft (ook in de live
 * inspector, die op traceId groepeert). Geen exporter (Fase 1), geen globale
 * registratie en geen auto-instrumentatie: de B3-headers blijven leidend.
 */

const { trace, ROOT_CONTEXT, TraceFlags } = require('@opentelemetry/api');
const { TracerProvider, RandomIdGenerator } = require('@opentelemetry/sdk-trace');

const idGenerator = new RandomIdGenerator();
const tracer = new TracerProvider({ idGenerator }).getTracer('pdp');

/**
 * Genereert een geldig TraceId (32 hex, niet-nul) via de OpenTelemetry SDK.
 */
function generateTraceId() {
  return idGenerator.generateTraceId();
}

/**
 * Genereert een geldig SpanId (16 hex, niet-nul) via de OpenTelemetry SDK.
 */
function generateSpanId() {
  return idGenerator.generateSpanId();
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
 * Start een SDK-span voor een ontvangen request. Met een geldige inkomende
 * TraceId wordt die de remote parent (§3.1.5); de span krijgt een nieuwe
 * SpanId. Zonder geldige TraceId start de SDK een nieuwe trace (§3.1.6).
 */
function startRequestSpan(naam, incomingTraceId, incomingSpanId) {
  let ctx = ROOT_CONTEXT;
  if (isValidId(incomingTraceId, 32)) {
    ctx = trace.setSpanContext(ROOT_CONTEXT, {
      traceId:    incomingTraceId.toLowerCase(),
      // Een remote parent moet een geldige SpanId hebben; ontbreekt die,
      // dan een tijdelijke — anders zou de SDK een nieuwe trace starten.
      spanId:     isValidId(incomingSpanId, 16) ? incomingSpanId.toLowerCase() : generateSpanId(),
      traceFlags: TraceFlags.SAMPLED,
      isRemote:   true,
    });
  }
  return tracer.startSpan(naam, {}, ctx);
}

/**
 * Middleware: neem X-B3-TraceId over of start een nieuwe trace, met een
 * nieuwe SpanId uit de SDK. Voegt req.trace toe en zet response-headers.
 */
function tracingMiddleware(req, res, next) {
  const span = startRequestSpan(
    `${req.method} ${req.path}`,
    req.headers['x-b3-traceid'] || null,
    req.headers['x-b3-spanid'] || null,
  );
  const { traceId, spanId } = span.spanContext();
  res.once?.('close', () => span.end());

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
