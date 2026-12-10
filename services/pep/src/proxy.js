'use strict';
/**
 * proxy.js — HTTP proxy-functie voor het doorzetten van requests naar registers
 *
 * Fase 4: registers vertrouwen uitsluitend op de 'claims' header die de PEP
 * samenstelt. De Authorization header wordt NIET meer doorgestuurd — registers
 * hebben hun eigen validateToken()-check verwijderd.
 *
 * Voegt toe aan elk doorgestuurd request:
 *   - 'claims' header (JSON met rol, uzovi, agb_code, sub uit PDP-beslissing)
 *   - X-B3-TraceId, X-B3-SpanId (nieuwe SpanId per downstream hop)
 *   - 'Accept: application/graphql-response+json' (RFC0040 §2.4 — Validatiemoment 4)
 *     Hiermee retourneert de GraphQL-server van het register (GraphQL Yoga)
 *     het correcte mediatype én HTTP 4xx bij volledige fouten (geen data).
 *     Zonder deze header valt Yoga terug op application/json + altijd HTTP 200.
 *
 * Foutafhandeling:
 *   - Timeout (ECONNABORTED/ETIMEDOUT) → [17] 504 Gateway Timeout
 *   - Netwerk-/verbindingsfout         → [16] 502 Bad Gateway
 *   - Overige fouten                   → [15] 500 Internal Server Error
 */

const fetchClient  = require('./fetch-client');
const logger = require('./logger');
const { downstreamTraceHeaders } = require('./tracing');

/**
 * @param {object} opts
 * @param {string}  opts.targetUrl       — volledige URL van het register
 * @param {object}  opts.body            — originele request body
 * @param {string}  opts.claimsHeader    — gebouwde claims-header waarde
 * @param {object}  opts.trace           — { traceId, spanId }
 * @param {string}  [opts.sourceComponent] — optioneel; ITEM-0058 Fase C. Wanneer
 *                                          truthy wordt `X-Source-Component` mee-
 *                                          gestuurd naar het register zodat
 *                                          PIP-flows als zodanig herkenbaar zijn.
 * @param {number}  [opts.timeout=10000] — timeout in ms
 */
async function proxyRequest({ targetUrl, body, claimsHeader, trace, sourceComponent, timeout = 10_000 }) {
  const downstreamHeaders = {
    'Content-Type': 'application/json',                      // request body is JSON (RFC0040 §2.4 ¶CAUTION)
    'Accept':       'application/graphql-response+json',     // RFC0040 §2.4 — triggers correcte CT + HTTP 4xx bij volledige fouten
    'claims':       claimsHeader,
    ...downstreamTraceHeaders(trace.traceId, sourceComponent),
  };

  logger.debug('PEP proxy request', {
    targetUrl,
    traceId: trace.traceId,
  });

  const start = Date.now();

  try {
    const response = await fetchClient.post(targetUrl, body, {
      headers: downstreamHeaders,
      timeout,
      validateStatus: () => true,
    });

    logger.info('PEP proxy response', {
      targetUrl,
      status: response.status,
      durationMs: Date.now() - start,
      traceId: trace.traceId,
    });

    return {
      status:  response.status,
      data:    response.data,
      headers: response.headers,
    };

  } catch (err) {
    const durationMs = Date.now() - start;
    const isTimeout = err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT'
      || (err.message && err.message.toLowerCase().includes('timeout'));

    logger.error('PEP proxy fout', {
      targetUrl, error: err.message, code: err.code,
      durationMs, traceId: trace.traceId,
    });

    if (isTimeout) {
      const te = new Error('Gateway Timeout');
      te.pepCode = 'GATEWAY_TIMEOUT';
      throw te;
    }

    const be = new Error('Bad Gateway');
    be.pepCode = 'BAD_GATEWAY';
    throw be;
  }
}

module.exports = { proxyRequest };
