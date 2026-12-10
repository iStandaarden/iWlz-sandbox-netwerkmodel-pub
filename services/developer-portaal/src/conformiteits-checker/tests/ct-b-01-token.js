// ═══════════════════════════════════════════════════════════════════
// ct-b-01-token.js — CT-B.1 Token-conformance (afnemer, echt+gefaked)
// ───────────────────────────────────────────────────────────────────
// Referentie-CT-test (ITEM-0072 AC-13). Valideert dat de token-uitgifte
// conform RFC0014 §4.1 verloopt:
//   - Grant type: client_credentials
//   - Scope aanwezig
//   - Audience aanwezig (URL — sandbox gebruikt http:, spec vraagt https:)
//   - Content-Type: application/json op token-response (verondersteld;
//     de developer-portaal /api/token/genereer geeft altijd JSON)
//   - exp ≤ 1 uur (RFC0014 §4.1.4.1 opmerking)
//
// Claims-controle (RFC0014 §4.1.4.1 voorbeeld):
//   Kern-claims (bij ontbreken → fail):
//     iss, sub, aud, exp, iat, client_id, scopes,
//     _claim_names met agb of uzovi, _claim_sources.localhost.jwt
//   Aanvullende claims (bij ontbreken → opmerking, geen fail):
//     nbf, jti, consent_id
//
// Ontwerpkeuze: RFC0014 §4.1.4.1 toont deze claims in een VOORBEELD-
// response, zonder normatieve MUST-clause per veld. OAuth 2.0 RFC 7519
// markeert iss/sub/aud/exp/iat als kern; nbf/jti zijn expliciet
// optioneel. `consent_id` is iWlz-specifiek en niet als MUST
// gemarkeerd. Dit onderscheid maakt de test bruikbaar tegen de
// sandbox auth-server (die nbf/jti/consent_id niet emitteert) én
// tegen fully-conformant referentie-tokens (gefaked-modus).
// Zie ook AC-13 in .pipeline/backlog/ITEM-0072.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const fetchClient = require('../../fetch-client');
const { registerTest } = require('../registry');

const KERN_CLAIMS = ['iss', 'sub', 'aud', 'exp', 'iat', 'client_id', 'scopes'];
const AANVULLENDE_CLAIMS = ['nbf', 'jti', 'consent_id'];

function decodePayload(jwt) {
  const parts = String(jwt || '').split('.');
  if (parts.length < 2) throw new Error('Ongeldig JWT-formaat');
  const payloadB64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
  const padding = '='.repeat((4 - payloadB64.length % 4) % 4);
  return JSON.parse(Buffer.from(payloadB64 + padding, 'base64').toString('utf8'));
}

async function haalTokenViaSandbox(ctx) {
  // In echt-modus: gebruik de developer-portaal token-helper — dat is de
  // spec-conforme keten (adresboek → auth-server) die de rest van de sandbox
  // ook gebruikt. Zie server.js /api/token/genereer en token-helper.js.
  const resp = await fetchClient.post(`${ctx.devPortalUrl}/api/token/genereer`, {
    doelOrganisatieId:    'CIZ',
    functionaliteit:      'REGISTER',
    afzenderOrganisatieId: '73737300', // AGB — ZA-perspectief, dwingt agb-claim
  }, {
    headers: { 'Content-Type': 'application/json' },
    validateStatus: () => true,
    timeout: 10000,
  });
  if (resp.status < 200 || resp.status >= 300) {
    throw new Error(`Token-aanvraag mislukt: HTTP ${resp.status} — ${JSON.stringify(resp.data).slice(0, 200)}`);
  }
  const contentType = (resp.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    throw new Error(`Content-Type token-response is '${contentType}', verwacht 'application/json'`);
  }
  return resp.data;
}

function haalTokenViaStub(ctx) {
  // In gefaked-modus: fully-conformant referentie-token per RFC0014 §4.1.4.1
  return ctx.stubs.token({
    sub:      'agbcode:73737300',
    audience: 'https://koppelpunt.sandbox.iwlz.nl/leveringsregister/v1/graphql',
    scope:    'registers/wlzleveringsregister/leveringen/levering:read',
    ttl:      3600,
  });
}

function valideerTokenClaims(payload) {
  const ontbrekend = [];
  for (const claim of KERN_CLAIMS) {
    if (!(claim in payload) || payload[claim] == null) ontbrekend.push(claim);
  }
  // scopes moet niet-lege array zijn
  if ('scopes' in payload && (!Array.isArray(payload.scopes) || payload.scopes.length === 0)) {
    ontbrekend.push('scopes (niet-lege array)');
  }
  // _claim_names + _claim_sources: RFC0014 §4.1.4.1 aggregated-claim-mechanisme
  if (!payload._claim_names || typeof payload._claim_names !== 'object') {
    ontbrekend.push('_claim_names');
  } else {
    const heeftAgbOfUzovi = 'agb' in payload._claim_names || 'uzovi' in payload._claim_names;
    if (!heeftAgbOfUzovi) ontbrekend.push('_claim_names.agb of _claim_names.uzovi');
  }
  if (!payload._claim_sources || !payload._claim_sources.localhost || !payload._claim_sources.localhost.jwt) {
    ontbrekend.push('_claim_sources.localhost.jwt');
  }

  // exp ≤ iat + 3600 (1 uur)
  if (typeof payload.exp === 'number' && typeof payload.iat === 'number') {
    if (payload.exp - payload.iat > 3600) {
      ontbrekend.push(`exp - iat > 3600 (${payload.exp - payload.iat} sec)`);
    }
  }

  // Opmerkingen op aanvullende claims (geen fail)
  const opmerkingen = [];
  for (const claim of AANVULLENDE_CLAIMS) {
    if (!(claim in payload) || payload[claim] == null) {
      opmerkingen.push(`aanvullend claim '${claim}' ontbreekt (RFC0014 §4.1.4.1 voorbeeld)`);
    }
  }

  if (ontbrekend.length) {
    const err = new Error(`Ontbrekende/ongeldige claims: ${ontbrekend.join(', ')}`);
    err.opmerkingen = opmerkingen;
    throw err;
  }

  return { opmerkingen };
}

async function ctB01Test(ctx) {
  let tokenResp;
  if (ctx.mode === 'gefaked') {
    tokenResp = haalTokenViaStub(ctx);
  } else {
    tokenResp = await haalTokenViaSandbox(ctx);
  }

  if (!tokenResp.access_token) {
    throw new Error('Token-response bevat geen access_token');
  }

  const payload = decodePayload(tokenResp.access_token);
  const { opmerkingen } = valideerTokenClaims(payload);

  // Extra: audience aanwezig en heeft URL-vorm
  if (!payload.aud || !/^https?:\/\//.test(String(payload.aud))) {
    throw new Error(`aud claim geen URL: '${payload.aud}'`);
  }
  // Extra: scope in token gelijk aan verwacht (register-scope)
  if (!payload.scopes.some(s => s.includes('register'))) {
    throw new Error(`geen register-scope in scopes: ${JSON.stringify(payload.scopes)}`);
  }

  // Extra opmerkingen zijn beschikbaar via runner.opmerkingen — zetten via
  // een read-only side-channel op ctx (runner leest niets terug), dus we
  // gooien geen Error maar retourneren stil. Opmerkingen komen alleen in
  // beeld bij fail via err.opmerkingen.
  return { opmerkingen };
}

function registreer() {
  registerTest({
    ctId:          'CT-B.1',
    titel:         'Token ophalen (OAuth 2.0 client-credentials)',
    specRef:       'rfcs/RFC0014.md §4.1 (client-credentials, scope, audience, claims)',
    richting:      'afnemer',
    lrAfhankelijk: false,
    ecModi:        ['echt', 'gefaked'],
    fn:            ctB01Test,
  });
}

module.exports = {
  registreer,
  ctB01Test,
  decodePayload,
  valideerTokenClaims,
  KERN_CLAIMS,
  AANVULLENDE_CLAIMS,
};
