'use strict';
/**
 * errors.js — RFC0014 §6 foutcodes PEP GraphQL endpoint
 *
 * §6.1 Autorisatieserver foutcodes [01]-[06]: buiten scope PDP
 * §6.2 PEP GraphQL endpoint foutcodes [07]-[17]: geïmplementeerd hier
 *
 * Gebruik: PdpError gooit een error met code, message en http_status.
 * De PDP index.js vangt deze en vertaalt naar het juiste HTTP-antwoord.
 */

const ERRORS = {
  // [07] Syntaxfout in de GraphQL query
  INVALID_QUERY_SYNTAX: {
    code: '[07]', message: 'Invalid Query Syntax', http_status: 400,
  },
  // [08] Geen operatie opgegeven in de request
  NO_OPERATION: {
    code: '[08]', message: 'No Operation', http_status: 400,
  },
  // [09] Scope in token dekt de gevraagde operatie niet
  INVALID_SCOPE: {
    code: '[09]', message: 'Invalid Scope', http_status: 400,
  },
  // [10] Ontbrekend of verlopen token
  UNAUTHORIZED: {
    code: '[10]', message: 'Unauthorized', http_status: 401,
  },
  // [11] Ongeldig clientcertificaat (mTLS)
  INVALID_CLIENT_CERTIFICATE: {
    code: '[11]', message: 'Invalid Client Certificate', http_status: 403,
  },
  // [12] Algemeen geweigerd — bv. onbekende rol
  NOT_ALLOWED: {
    code: '[12]', message: 'Not Allowed', http_status: 403,
  },
  // [13] OPA policy heeft toegang geweigerd
  ACCESS_DENIED: {
    code: '[13]', message: 'Policy: Access Denied', http_status: 403,
  },
  // [14] Token-scopes matchen niet met de gevraagde GraphQL-operatie
  REQUEST_DOES_NOT_MATCH_SCOPES: {
    code: '[14]', message: 'Request Does Not Match Scopes', http_status: 403,
  },
  // [15] Interne fout in PDP/OPA
  INTERNAL_SERVER_ERROR: {
    code: '[15]', message: 'Internal Server Error', http_status: 500,
  },
  // [16] Upstream resource server niet bereikbaar
  BAD_GATEWAY: {
    code: '[16]', message: 'Bad Gateway', http_status: 502,
  },
  // [17] Upstream resource server reageert niet op tijd
  GATEWAY_TIMEOUT: {
    code: '[17]', message: 'Gateway Timeout', http_status: 504,
  },
};

class PdpError extends Error {
  constructor(errorKey, detail = '') {
    const def = ERRORS[errorKey] || ERRORS.INTERNAL_SERVER_ERROR;
    super(def.message);
    this.code        = def.code;
    this.http_status = def.http_status;
    this.detail      = detail;
    this.errorKey    = errorKey;
  }
}

module.exports = { PdpError };
