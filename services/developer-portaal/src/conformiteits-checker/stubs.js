// ═══════════════════════════════════════════════════════════════════
// stubs.js — Gefaked-modus stubs (ITEM-0072 Fase A)
// ───────────────────────────────────────────────────────────────────
// In gefaked-modus (AC-4) worden adresboek, token en PEP niet echt
// aangeroepen. In plaats daarvan levert deze module lokale stubs met
// een vooraf bepaald antwoord — voldoende voor een kale debug-test
// zonder afhankelijkheid van de sandbox-keten.
//
// De gefaked-token is bewust volledig spec-conform per RFC0014 §4.1.4.1:
// alle claims uit het voorbeeld (iss, sub, aud, exp, nbf, iat, jti,
// client_id, scopes, consent_id, _claim_names, _claim_sources).
// Dit stelt de conformiteits-checker in staat om zich af te zetten
// tegen een fully-conformant reference-token in gefaked-modus.
//
// De gefaked-token is NIET RS256-gesigneerd (payload-only). De
// harness gebruikt hem alleen voor claim-inspectie, niet voor echte
// autorisatie-aanroepen.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const crypto = require('crypto');

function base64url(input) {
  return Buffer.from(input).toString('base64')
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function fakedNestedJwt(agb, uzovi) {
  // HS256 zonder echte signature — payload-only voor claim-inspectie
  const header  = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64url(JSON.stringify({
    ...(agb   ? { agb   } : {}),
    ...(uzovi ? { uzovi } : {}),
  }));
  return `${header}.${payload}.stub-signature-not-verified`;
}

function fakedToken({
  sub = 'agbcode:73737300',
  audience = 'https://koppelpunt.sandbox.iwlz.nl/leveringsregister/v1/graphql',
  scope = 'registers/wlzleveringsregister/leveringen/levering:read',
  ttl = 3600,
} = {}) {
  const now = Math.floor(Date.now() / 1000);
  const uzovi = sub.startsWith('uzovi:')   ? sub.replace('uzovi:',   '') : null;
  const agb   = sub.startsWith('agbcode:') ? sub.replace('agbcode:', '') : null;

  const header  = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'stub-kid' }));
  const payload = {
    iss:        'auth.nid',
    sub,
    aud:        audience,
    exp:        now + ttl,
    nbf:        now,
    iat:        now,
    jti:        crypto.randomUUID(),
    client_id:  sub,
    scopes:     [scope],
    consent_id: crypto.randomUUID(),
    _claim_names: {
      ...(uzovi ? { uzovi: 'localhost' } : {}),
      ...(agb   ? { agb:   'localhost' } : {}),
    },
    _claim_sources: {
      localhost: { jwt: fakedNestedJwt(agb, uzovi) },
    },
  };

  const encodedPayload = base64url(JSON.stringify(payload));
  return {
    access_token: `${header}.${encodedPayload}.stub-signature-not-verified`,
    token_type:   'Bearer',
    expires_in:   ttl,
    _meta: {
      gegevensdienstId: 'STUB_REGISTER_TST',
      tokenEndpoint:    'https://stub/auth/token',
      audience,
      scope,
      sub,
      modus:           'gefaked',
    },
  };
}

function fakedAdresboekEntry({ gegevensdienstId, tokenEndpoint, resourceEndpoint, systeemrolcode }) {
  return {
    gegevensdienstId,
    tokenEndpoint:  { tokenEndpointuri: tokenEndpoint },
    systeemrollen: [
      {
        systeemrolcode,
        resourceEndpoint: { resourceEndpointuri: resourceEndpoint },
      },
    ],
  };
}

// PEP-mock in gefaked-modus: geeft een leeg-maar-geldig GraphQL-antwoord
// terug op elke query. Dient uitsluitend als debug-baseline zodat de
// harness kan aantonen dat de aanroep-vorm correct is.
function fakedPepResponse({ query }) {
  return {
    data: null,
    extensions: { modus: 'gefaked', query: (query || '').slice(0, 80) },
  };
}

module.exports = {
  fakedToken,
  fakedAdresboekEntry,
  fakedPepResponse,
  fakedNestedJwt,
  base64url,
};
