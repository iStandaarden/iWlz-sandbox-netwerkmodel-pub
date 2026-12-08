'use strict';
/**
 * tracing.js — RFC0022a Tracelogging via OpenTelemetry SDK (identiek aan PDP)
 *
 * X-B3-TraceId: 32 hex lowercase, niet alleen nullen
 * X-B3-SpanId:  16 hex lowercase, niet alleen nullen
 *
 * RFC0022a §3.1.1: voor elke ontvangen request wordt een NIEUWE SpanId
 * gegenereerd; de inkomende client-SpanId wordt nooit overgenomen.
 * Voor correlatie met de client-log registreren we de inkomende SpanId
 * apart in `req.trace.incomingSpanId` (zie RFC0022a §3.1.7 voorbeeldflow).
 */

const { trace } = require('@opentelemetry/api');
const crypto    = require('crypto');
const logger    = require('./logger');

function generateTraceId() {
  let id;
  do { id = crypto.randomBytes(16).toString('hex'); }
  while (/^0+$/.test(id));
  return id;
}

function generateSpanId() {
  let id;
  do { id = crypto.randomBytes(8).toString('hex'); }
  while (/^0+$/.test(id));
  return id;
}

function isValidId(id, len) {
  if (!id || typeof id !== 'string') return false;
  if (id.length !== len) return false;
  if (!/^[0-9a-f]+$/i.test(id)) return false;
  if (/^0+$/.test(id)) return false;
  return true;
}

function getOrCreateTraceContext(incomingTraceId = null) {
  const activeSpan = trace.getActiveSpan();
  if (activeSpan) {
    const ctx = activeSpan.spanContext();
    return { traceId: ctx.traceId, spanId: ctx.spanId, source: 'otel' };
  }
  const traceId = isValidId(incomingTraceId, 32)
    ? incomingTraceId.toLowerCase()
    : generateTraceId();
  return { traceId, spanId: generateSpanId(), source: 'generated' };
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

function tracingMiddleware(req, res, next) {
  const incomingTrace  = req.headers['x-b3-traceid'] || null;
  const incomingSpanRaw = req.headers['x-b3-spanid'] || null;
  const incomingSpanId  = isValidIncomingSpanId(incomingSpanRaw) ? incomingSpanRaw : null;

  const { traceId, spanId } = getOrCreateTraceContext(incomingTrace);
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
  isValidIncomingSpanId,
};
