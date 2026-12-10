'use strict';
/**
 * fetch-client.js — kleine HTTP-client op basis van de ingebouwde fetch.
 *
 * Vervangt axios. Biedt precies het deel van axios dat deze sandbox
 * gebruikte, met hetzelfde gedrag, zodat de aanroepen en de
 * foutafhandeling ongewijzigd blijven:
 *
 *   fetchClient.get(url, config)
 *   fetchClient.post(url, data, config)
 *   fetchClient.put(url, data, config)
 *     config: { headers, timeout (ms, 0 = geen), validateStatus }
 *
 *   Antwoord: { status, statusText, headers, data }
 *     headers — gewoon object met kleine letters, zoals bij axios
 *     data    — JSON als het antwoord JSON is, anders tekst ('' bij leeg)
 *
 *   Fout (HttpFout):
 *     - status buiten validateStatus (standaard 2xx):
 *         "Request failed with status code <n>", code ERR_BAD_REQUEST (4xx)
 *         of ERR_BAD_RESPONSE (5xx), met .status en .response
 *     - timeout: "timeout of <n>ms exceeded", code ECONNABORTED
 *     - netwerkfout: bericht en code van de onderliggende fout,
 *         bijv. "connect ECONNREFUSED 172.18.0.5:3003", code ECONNREFUSED
 *
 * Request-headers: een object als body wordt JSON (Content-Type
 * application/json, tenzij al gezet). Accept is standaard dezelfde als bij
 * axios; GraphQL Yoga kiest op basis daarvan het antwoordformaat.
 * Headers met waarde undefined, null of false worden weggelaten.
 *
 * Elke service heeft een eigen, identieke kopie (eigen Docker build-context).
 */

const STANDAARD_ACCEPT = 'application/json, text/plain, */*';

class HttpFout extends Error {
  constructor(message, { code, response, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'HttpFout';
    this.code = code;
    if (response) {
      this.response = response;
      this.status   = response.status;
    }
  }
}

const standaardValidateStatus = (status) => status >= 200 && status < 300;

function isRuweBody(data) {
  return typeof data === 'string'
    || data instanceof URLSearchParams
    || data instanceof ArrayBuffer
    || ArrayBuffer.isView(data)
    || (typeof Blob !== 'undefined' && data instanceof Blob)
    || (typeof FormData !== 'undefined' && data instanceof FormData);
}

async function request(method, url, data, config = {}) {
  const {
    headers: configHeaders = {},
    timeout = 0,
    validateStatus = standaardValidateStatus,
  } = config;

  const headers = new Headers();
  for (const [naam, waarde] of Object.entries(configHeaders)) {
    if (waarde === undefined || waarde === null || waarde === false) continue;
    headers.set(naam, String(waarde));
  }
  if (!headers.has('accept')) headers.set('accept', STANDAARD_ACCEPT);

  let body;
  if (data !== undefined && data !== null) {
    if (isRuweBody(data)) {
      body = data;
    } else {
      body = JSON.stringify(data);
      if (!headers.has('content-type')) headers.set('content-type', 'application/json');
    }
  }

  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body,
      signal: timeout > 0 ? AbortSignal.timeout(timeout) : undefined,
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new HttpFout(`timeout of ${timeout}ms exceeded`, { code: 'ECONNABORTED', cause: err });
    }
    // fetch geeft "fetch failed" met de echte oorzaak in err.cause
    // (bij meerdere adressen een AggregateError met de code).
    const oorzaak = err?.cause;
    const code    = oorzaak?.code || err?.code;
    const bericht = oorzaak?.message || code || err?.message || 'Network Error';
    throw new HttpFout(bericht, { code, cause: err });
  }

  const tekst = await res.text();
  let parsed = tekst;
  if (tekst !== '') {
    try { parsed = JSON.parse(tekst); } catch { /* geen JSON: tekst houden */ }
  }

  const response = {
    status:     res.status,
    statusText: res.statusText,
    headers:    Object.fromEntries(res.headers),
    data:       parsed,
  };

  if (!validateStatus(res.status)) {
    throw new HttpFout(`Request failed with status code ${res.status}`, {
      code: res.status >= 500 ? 'ERR_BAD_RESPONSE' : 'ERR_BAD_REQUEST',
      response,
    });
  }
  return response;
}

module.exports = {
  get:  (url, config)       => request('GET',  url, undefined, config),
  post: (url, data, config) => request('POST', url, data, config),
  put:  (url, data, config) => request('PUT',  url, data, config),
  request,
  HttpFout,
};
