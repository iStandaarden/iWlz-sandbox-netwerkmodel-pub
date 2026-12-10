'use strict';
/**
 * token.js — nID JWT uitgever
 *
 * Simuleert het VECOZO nID token endpoint conform:
 * https://wlz.atlassian.net/wiki/spaces/IWLZAS/pages/229441537
 *
 * JWT structuur (nID spec §3.2):
 *
 *   Header: { alg: "RS256", kid: "nid-key-<RFC 7638-thumbprint>" }
 *   Payload:
 *     iss           — "auth.nid"
 *     sub           — "uzovi:5509" of "agbcode:12345678"
 *     aud           — audience (register URL)
 *     client_id     — zelfde als sub
 *     scopes        — gevraagde scopes als array
 *     act.sub       — systeemidentiteit portaal (BSN/OIN)
 *     _claim_names  — { agb: "localhost", uzovi: "localhost" }
 *     _claim_sources— { localhost: { jwt: "eyJ..." } }  (nested JWT, HS256)
 *
 *   Nested JWT (in _claim_sources.localhost.jwt):
 *     Bevat { agb, uzovi } zodat registers partijidentiteit kunnen bepalen
 *     Gesigned met NESTED_SECRET (HS256, intern gebruik)
 */

const crypto  = require('crypto');
const { SignJWT } = require('jose');
const { privateKey, kid } = require('./keys');

const ISSUER        = 'auth.nid';
const TOKEN_TTL     = parseInt(process.env.TOKEN_TTL_SECONDS || '3600'); // seconden — dev: kort voor inspector visibility
const NESTED_SECRET = process.env.NESTED_JWT_SECRET || 'nid_nested_secret_dev';

// jose tekent met een KeyObject (RS256) of met bytes (HS256).
const SIGN_KEY        = crypto.createPrivateKey(privateKey);
const NESTED_SIGN_KEY = new TextEncoder().encode(NESTED_SECRET);

// Bekende clients (portalen die tokens mogen aanvragen)
const KNOWN_CLIENTS = {
  'zorgaanbieder-portaal':{ actor_sub: '90000000002' },
};

/**
 * issueToken(options)
 *
 * @param {string} options.clientId       — client die het token aanvraagt
 * @param {string} options.subjectSub     — "uzovi:5509" of "agbcode:12345678"
 * @param {string[]} options.scopes       — gevraagde scopes
 * @param {string} options.audience       — aud claim (register URL)
 * @returns {Promise<{ access_token, token_type, expires_in }>}
 */
async function issueToken({ clientId, subjectSub, scopes, audience, ttl }) {
  // ttl: optioneel — developer portaal kan een langere TTL meegeven (max 3600 sec conform RFC0014 §4.1)
  // Alle andere callers (ZK/ZA portaal, CIZ) gebruiken TOKEN_TTL (standaard)
  const effectiveTtl = (ttl && Number.isInteger(ttl) && ttl > 0)
    ? Math.min(ttl, 3600)
    : TOKEN_TTL;
  const isZorgkantoor  = subjectSub.startsWith('uzovi:');
  const isZorgaanbieder = subjectSub.startsWith('agbcode:');
  const isCiz          = subjectSub.startsWith('kvk:');

  const uzovi   = isZorgkantoor  ? subjectSub.replace('uzovi:', '')   : null;
  const agb     = isZorgaanbieder ? subjectSub.replace('agbcode:', '') : null;
  const kvk     = isCiz          ? subjectSub.replace('kvk:', '')     : null;

  // ITEM-0048 AC-B1: client-credentials-flow voor de OPA-PDP-service-identiteit.
  // De PIP-keten (adresboek → auth-server → PEP) krijgt zo een eigen subject zonder
  // partij-claim (geen uzovi/agb/kvk). `organization_type` wordt expliciet als
  // top-level claim toegevoegd zodat OPA-Rego policies de service-identiteit
  // kunnen onderscheiden van zorgkantoor/zorgaanbieder/CIZ-tokens.
  const isOpaPdpService = subjectSub === 'opa-pdp-service';
  const organization_type = isOpaPdpService ? 'PDP_SERVICE' : null;

  // Nested JWT: bevat partijattributen (agb, uzovi, kvk)
  // Register-jwt.js decodeert dit om rol en partij_id te bepalen
  const nestedPayload = {
    ...(uzovi ? { uzovi } : {}),
    ...(agb   ? { agb   } : {}),
    ...(kvk   ? { kvk   } : {}),
  };
  const client   = KNOWN_CLIENTS[clientId] || { actor_sub: clientId };
  const now      = Math.floor(Date.now() / 1000);

  const nestedJwt = await new SignJWT(nestedPayload)
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt(now)
    .setExpirationTime(now + effectiveTtl)
    .sign(NESTED_SIGN_KEY);

  const payload = {
    iss:        ISSUER,
    sub:        subjectSub,
    aud:        audience || 'https://netwerkpunt.iwlz.nl',
    iat:        now,
    exp:        now + effectiveTtl,
    client_id:  subjectSub,
    scopes:     scopes || [],

    // instantie_type: conform afsprakenstelsel §2.2.1
    // KVK = CIZ (indicatieorgaan), UZOVI = Zorgkantoor, AGB = Zorgaanbieder
    ...(kvk   ? { instantie_type: 'KVK'    } : {}),
    ...(uzovi ? { instantie_type: 'UZOVI'  } : {}),
    ...(agb   ? { instantie_type: 'AGB'   } : {}),

    // ITEM-0048 AC-B1: organization_type-claim voor systeem-clients zoals
    // `opa-pdp-service` (PIP-lookup-keten). RFC0052 versie-B §3.1 vereist deze
    // claim in het subject zodat policy-evaluatie de service-identiteit kan
    // onderscheiden van partij-tokens.
    ...(organization_type ? { organization_type } : {}),

    // Actor: de portaal-applicatie die namens de partij handelt
    act: { sub: client.actor_sub },

    // Aggregated claims conform RFC 8693 / nID spec
    _claim_names: {
      ...(uzovi ? { uzovi: 'localhost' } : {}),
      ...(agb   ? { agb:   'localhost' } : {}),
      ...(kvk   ? { kvk:   'localhost' } : {}),
    },
    _claim_sources: {
      localhost: { jwt: nestedJwt },
    },
  };

  // iat en exp staan al in de payload.
  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT', kid })
    .sign(SIGN_KEY);

  return {
    access_token: token,
    token_type:   'Bearer',
    expires_in:   effectiveTtl,
  };
}

module.exports = { issueToken, NESTED_SECRET };
