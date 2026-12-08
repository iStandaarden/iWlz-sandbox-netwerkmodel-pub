'use strict';
/**
 * errors.js — RFC0014 §6.2 PEP GraphQL endpoint foutcodes
 *
 * [07] 400  Invalid Query Syntax
 * [08] 400  No Operation
 * [09] 400  Invalid Scope
 * [10] 401  Unauthorized
 * [11] 403  Invalid Client Certificate
 * [12] 403  Not Allowed
 * [13] 403  Policy: Access Denied
 * [14] 403  Request Does Not Match Scopes
 * [15] 500  Internal Server Error
 * [16] 502  Bad Gateway
 * [17] 504  Gateway Timeout
 */

const ERRORS = {
  INVALID_QUERY_SYNTAX:       { code: '[07]', message: 'Invalid Query Syntax',         http_status: 400 },
  NO_OPERATION:               { code: '[08]', message: 'No Operation',                  http_status: 400 },
  INVALID_SCOPE:              { code: '[09]', message: 'Invalid Scope',                 http_status: 400 },
  UNAUTHORIZED:               { code: '[10]', message: 'Unauthorized',                  http_status: 401 },
  INVALID_CLIENT_CERTIFICATE: { code: '[11]', message: 'Invalid Client Certificate',    http_status: 403 },
  NOT_ALLOWED:                { code: '[12]', message: 'Not Allowed',                   http_status: 403 },
  POLICY_ACCESS_DENIED:       { code: '[13]', message: 'Policy: Access Denied',         http_status: 403 },
  REQUEST_DOES_NOT_MATCH_SCOPES:{ code: '[14]', message: 'Request Does Not Match Scopes', http_status: 403 },
  INTERNAL_SERVER_ERROR:      { code: '[15]', message: 'Internal Server Error',         http_status: 500 },
  BAD_GATEWAY:                { code: '[16]', message: 'Bad Gateway',                   http_status: 502 },
  GATEWAY_TIMEOUT:            { code: '[17]', message: 'Gateway Timeout',               http_status: 504 },
};

/**
 * Stuur een RFC0014-conforme foutresponse.
 *
 * @param {Response} res
 * @param {string}   errorKey  — sleutel uit ERRORS
 * @param {string}   [detail]  — optionele extra toelichting
 * @param {object}   [trace]   — { traceId, spanId }
 */
function sendError(res, errorKey, detail, trace = {}) {
  const err = ERRORS[errorKey] || ERRORS.INTERNAL_SERVER_ERROR;
  return res.status(err.http_status).json({
    allowed:       false,
    error_code:    err.code,
    error_message: err.message,
    http_status:   err.http_status,
    detail:        detail || undefined,
    trace_id:      trace.traceId || undefined,
    span_id:       trace.spanId  || undefined,
  });
}

module.exports = { sendError };
