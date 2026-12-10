'use strict';
/**
 * keys.js — RSA keypair voor nID JWT signing
 *
 * Genereert een RSA-2048 keypair bij opstart (dev).
 * In productie: laad private key uit secret/vault.
 *
 * Exporteert:
 *   privateKey  — PEM, voor het ondertekenen (token.js)
 *   publicKey   — PEM, voor de verificatie in /introspect
 *   jwk         — JWK object voor JWKS endpoint
 *   kid         — Key ID: RFC 7638-thumbprint van de publieke sleutel
 */

const crypto = require('crypto');

// Genereer RSA-2048 keypair synchron bij module-load
// In productie: vervangen door laden van cert uit secrets manager
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding:  { type: 'spki',  format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

// Key ID = 'nid-key-' + RFC 7638-thumbprint (SHA-256 over {e,kty,n}).
// De sleutel wordt bij elke start opnieuw gemaakt; met een vaste kid
// bleven PEP en PDP de oude sleutel uit hun JWKS-cache gebruiken en
// weigerden ze elk nieuw token ("invalid signature"). Met een kid per
// sleutel is een nieuwe sleutel een onbekende kid, en die haalt de
// JWKS-client zelf op.
function thumbprint(jwk) {
  const canoniek = JSON.stringify({ e: jwk.e, kty: 'RSA', n: jwk.n });
  return crypto.createHash('sha256').update(canoniek).digest('base64url');
}
const KID = `nid-key-${thumbprint(crypto.createPublicKey(publicKey).export({ format: 'jwk' }))}`;

// Bouw JWK object voor het JWKS endpoint (/.well-known/jwks.json)
// OPA en jwt.js gebruiken dit om handtekeningen te verifiëren
function buildJwk() {
  const keyObj  = crypto.createPublicKey(publicKey);
  const jwkRaw  = keyObj.export({ format: 'jwk' });
  return {
    kty: 'RSA',
    use: 'sig',
    alg: 'RS256',
    kid: KID,
    n:   jwkRaw.n,
    e:   jwkRaw.e,
  };
}

module.exports = {
  privateKey,
  publicKey,
  kid: KID,
  jwk: buildJwk(),
  thumbprint,
};
