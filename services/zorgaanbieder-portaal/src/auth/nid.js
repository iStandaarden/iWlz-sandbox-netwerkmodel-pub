'use strict';
/**
 * auth/nid.js — nID token management (Zorgaanbieder Portaal)
 *
 * Vraagt Bearer tokens aan bij de auth-server (simulatie VECOZO nID).
 * Geen terugvaloptie: is de auth-server onbereikbaar, dan faalt de aanroep
 * zichtbaar (in een testomgeving wil je die fout juist zien).
 *
 * Gebruik:
 *   const { getToken, getTokenVoorAgb, SCOPE_BR, SCOPE_IR, SCOPE_LR } = require('../auth/nid');
 *
 *   getTokenVoorAgb(agbCode, tokenEndpointuri, resourceEndpointuri, scope)
 *     — token als Zorgaanbieder; tokenEndpointuri en resourceEndpointuri komen uit adresboek,
 *       scope is verplicht en wordt door de aanroepende module expliciet meegegeven
 *       (SCOPE_BR / SCOPE_IR / SCOPE_LR — één van de vaste constanten hieronder).
 *   getToken()  — portaal-eigen token (systeemaanroepen)
 *
 * Ontwerpprincipe (ITEM-0093):
 *   De scope wordt NIET afgeleid uit de audience-URL. URL's zijn vrij te kiezen
 *   (mock/opvang-routes bevatten de registernaam niet); alleen de aanroepende module
 *   weet met welk register hij spreekt en welke scope daar bij hoort. Client-side
 *   controleren we uitsluitend dat er een scope meegegeven is; of de scope de operatie
 *   dekt en of de afnemer het register mag bevragen blijft aan de PEP/PDP (validateScopes).
 */

const fetchClient  = require('../fetch-client');
const logger = require('../logger');

const NID_URL        = process.env.NID_AUTH_URL          || 'http://auth-server:4002';
const CLIENT_ID      = process.env.NID_CLIENT_ID         || 'zorgaanbieder-portaal';

// Per-resource scope constanten conform RFC0014 §4.1.2.
// Een token heeft één audience (resource-server URL) en mag alleen scopes bevatten
// die bij dat register horen. IR- en BR-scopes mogen NIET gecombineerd worden.
const SCOPE_IR = 'registers/wlzindicatieregister/indicaties/indicatie:read';
const SCOPE_BR = 'registers/wlzbemiddelingsregister/bemiddelingen/bemiddeling:read';
const SCOPE_LR = 'registers/wlzleveringsregister/leveringen/levering:read';
const SCOPE_ZA_NOTIFICATIE = 'organisaties/zorgaanbieder/notificaties/notificatie:create';

// Behoud voor getToken() (portaal-eigen systeemaanroepen)
const ZA_SCOPES = SCOPE_ZA_NOTIFICATIE;

// Token cache: agbCode → { token, expiry }
const _cache = new Map();

// ── getTokenVoorAgb ───────────────────────────────────────────────────────────
// Haalt een nID actor-token op voor de opgegeven AGB-code.
// tokenEndpointuri en resourceEndpointuri komen uit het adresboek (RFC0003).
// audience = resourceEndpointuri (de URL van de resource-server) — RFC0014 §4.1.3.
// scope is verplicht en wordt door de aanroeper meegegeven (nooit afgeleid uit URL).
// Cache key bevat resourceEndpointuri + scope zodat register-tokens apart gecached worden.
async function getTokenVoorAgb(agbCode, tokenEndpointuri, resourceEndpointuri, scope, traceContext = {}) {
  if (!agbCode || !/^\d{8}$/.test(agbCode)) {
    throw new Error(`Ongeldige AGB-code: ${agbCode}`);
  }
  if (!tokenEndpointuri || !resourceEndpointuri) {
    throw new Error(`getTokenVoorAgb: tokenEndpointuri en resourceEndpointuri zijn verplicht (agbCode=${agbCode})`);
  }
  if (!scope || typeof scope !== 'string') {
    throw new Error(`getTokenVoorAgb: scope is verplicht (agbCode=${agbCode}) — geef SCOPE_BR/SCOPE_IR/SCOPE_LR expliciet mee`);
  }

  const cacheKey = `agb:${agbCode}:${resourceEndpointuri}:${scope}`;
  const cached   = _cache.get(cacheKey);
  if (cached && Date.now() < cached.expiry - 60_000) return cached.token;

  // nID auth-server via tokenEndpointuri uit adresboek
  // RFC0022a §3.1.2: X-B3-TraceId en X-B3-SpanId verplicht doorgeven
  try {
    const r = await fetchClient.post(
      tokenEndpointuri,
      {
        grant_type:   'client_credentials',
        scope,
        audience:     resourceEndpointuri,
        // Actor-request: portaal vraagt token namens ZA met agbCode
        access_token: { sub: `agbcode:${agbCode}` },
      },
      {
        headers: {
          'Content-Type':        'application/json',
          'X-Client-Id':         CLIENT_ID,
          'X-B3-TraceId':        traceContext.traceId  || '',
          'X-B3-SpanId':         traceContext.spanId   || '',
          'X-Inspector-Flow':    traceContext.flowType || 'raadpleging',
        },
        timeout: 5000,
      }
    );
    const token  = r.data.access_token;
    const expiry = Date.now() + (r.data.expires_in * 1000);
    _cache.set(cacheKey, { token, expiry });
    logger.debug('nID token opgehaald', { agbCode, resourceEndpointuri });
    return token;
  } catch (nidErr) {
    logger.warn('nID auth-server niet bereikbaar', { agbCode, error: nidErr.message });
  }

  throw new Error(`Kan geen token aanvragen voor AGB ${agbCode}`);
}

// ── getToken ──────────────────────────────────────────────────────────────────
async function getToken(traceContext = {}) {
  const cacheKey = 'portaal';
  const cached   = _cache.get(cacheKey);
  if (cached && Date.now() < cached.expiry - 60_000) return cached.token;

  try {
    const r = await fetchClient.post(
      `${NID_URL}/token`,
      { grant_type: 'client_credentials', scope: ZA_SCOPES },
      {
        headers: {
          'Content-Type':     'application/json',
          'X-Client-Id':      CLIENT_ID,
          'X-B3-TraceId':     traceContext.traceId  || '',
          'X-B3-SpanId':      traceContext.spanId   || '',
          'X-Inspector-Flow': traceContext.flowType || 'raadpleging',
        },
        timeout: 5000,
      }
    );
    const token  = r.data.access_token;
    const expiry = Date.now() + (r.data.expires_in * 1000);
    _cache.set(cacheKey, { token, expiry });
    return token;
  } catch {
    throw new Error('Kan geen portaal-token aanvragen');
  }
}

module.exports = {
  getToken,
  getTokenVoorAgb,
  // Scope-constanten conform RFC0014 §4.1.2 — de aanroepende module bepaalt de scope.
  SCOPE_BR,
  SCOPE_IR,
  SCOPE_LR,
  SCOPE_ZA_NOTIFICATIE,
};
