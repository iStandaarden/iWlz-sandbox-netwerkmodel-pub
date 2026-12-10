'use strict';
/**
 * tracing.js — RFC0022a Tracelogging via OpenTelemetry SDK
 * (zelfde kern als bemiddelingsregister/src/tracing.js, plus PEP-extra's)
 *
 * X-B3-TraceId: 32 hex lowercase, niet alleen nullen
 * X-B3-SpanId:  16 hex lowercase, niet alleen nullen
 *
 * RFC0022a §3.1.1 / Afsprakenstelsel Logging §3.1: TraceId en SpanId worden
 * gegenereerd met de OpenTelemetry SDK. Per ontvangen request start een
 * SDK-span; een geldige inkomende TraceId wordt de remote parent, zodat de
 * keten één trace blijft (ook in de live inspector, die op traceId
 * groepeert). Geen exporter (Fase 1), geen globale registratie en geen
 * auto-instrumentatie: de B3-headers blijven leidend.
 *
 * Voor elke ontvangen request wordt een NIEUWE SpanId gegenereerd; de
 * inkomende client-SpanId wordt nooit gepropageerd. Voor correlatie met de
 * client-log registreren we de inkomende SpanId apart in
 * `req.trace.incomingSpanId` (zie RFC0022a §3.1.7 voorbeeldflow).
 */

const { trace, ROOT_CONTEXT, TraceFlags } = require('@opentelemetry/api');
const { TracerProvider, RandomIdGenerator } = require('@opentelemetry/sdk-trace');
const logger = require('./logger');

const idGenerator = new RandomIdGenerator();
const tracer = new TracerProvider({ idGenerator }).getTracer('pep');

function generateTraceId() {
  return idGenerator.generateTraceId();
}

function generateSpanId() {
  return idGenerator.generateSpanId();
}

function isValidId(id, len) {
  if (!id || typeof id !== 'string') return false;
  if (id.length !== len) return false;
  if (!/^[0-9a-f]+$/i.test(id)) return false;
  if (/^0+$/.test(id)) return false;
  return true;
}

/**
 * Valideert een inkomende X-B3-SpanId conform RFC0022a §3.1.4.
 * Geldig = 16 hex chars, lowercase, niet uitsluitend nullen.
 * Uppercase wordt expliciet als ongeldig beschouwd: B3-spec vereist
 * lowercase hex, en stilzwijgend toLowerCase() zou een ongeldige
 * client-header maskeren in plaats van te rapporteren als `null`.
 */
function isValidIncomingSpanId(id) {
  if (!id || typeof id !== 'string') return false;
  if (id.length !== 16) return false;
  if (!/^[0-9a-f]{16}$/.test(id)) return false;   // lowercase-hex only
  if (/^0+$/.test(id)) return false;
  return true;
}

/**
 * Start een SDK-span voor een ontvangen request. Met een geldige inkomende
 * TraceId wordt die de remote parent; de span krijgt een nieuwe SpanId.
 * Zonder geldige TraceId start de SDK een nieuwe trace.
 */
function startRequestSpan(naam, incomingTraceId, incomingSpanId) {
  let ctx = ROOT_CONTEXT;
  if (isValidId(incomingTraceId, 32)) {
    ctx = trace.setSpanContext(ROOT_CONTEXT, {
      traceId:    incomingTraceId.toLowerCase(),
      // Een remote parent moet een geldige SpanId hebben; ontbreekt die,
      // dan een tijdelijke — anders zou de SDK een nieuwe trace starten.
      spanId:     incomingSpanId || generateSpanId(),
      traceFlags: TraceFlags.SAMPLED,
      isRemote:   true,
    });
  }
  return tracer.startSpan(naam, {}, ctx);
}

function tracingMiddleware(req, res, next) {
  const incomingTrace   = req.headers['x-b3-traceid'] || null;
  const incomingSpanRaw = req.headers['x-b3-spanid'] || null;
  const incomingSpanId  = isValidIncomingSpanId(incomingSpanRaw) ? incomingSpanRaw : null;

  const span = startRequestSpan(`${req.method} ${req.path}`, incomingTrace, incomingSpanId);
  const { traceId, spanId } = span.spanContext();
  res.once?.('close', () => span.end());

  // BELANGRIJK (RFC0022a §3.1.1): spanId is altijd een nieuwe waarde.
  // incomingSpanId is alleen voor correlatie/logging, NOOIT voor downstream-propagatie.
  req.trace = { traceId, spanId, incomingSpanId };

  res.setHeader('X-B3-TraceId', traceId);
  res.setHeader('X-B3-SpanId',  spanId);

  logger.debug('tracingMiddleware', {
    traceId,
    spanId,
    incomingSpanId,
  });

  next();
}

/**
 * Geeft headers terug om door te sturen naar downstream services.
 * Genereert een nieuwe SpanId voor elke downstream hop (RFC0022a §3.1.1).
 *
 * @param {string} traceId          — X-B3-TraceId van het inkomende request
 * @param {string} [sourceComponent] — optioneel; wanneer truthy wordt
 *                                     `X-Source-Component: <sourceComponent>`
 *                                     toegevoegd. Wanneer falsy/afwezig blijft
 *                                     de header weg, zodat gewone portaal-flows
 *                                     géén sourceComponent meekrijgen
 *                                     (ITEM-0058 Fase B).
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
  isValidIncomingSpanId,
};
