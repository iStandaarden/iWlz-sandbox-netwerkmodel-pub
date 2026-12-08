'use strict';
/**
 * claims.js — X-Claims header samenstellen
 *
 * Conform RFC0014 §4.2 (PEP Claims header):
 *   - JWT payload zonder header en signature
 *   - Bevat: iss, sub, aud, scopes, act (als aanwezig)
 *   - Aangevuld met: rol, uzovi/agb_code (uit inner JWT)
 *   - Als JSON-string in request-header 'claims'
 *
 * De resource-server gebruikt deze header om de identiteit van de actor
 * te kennen zonder zelf het JWT te hoeven valideren.
 *
 * @param {object} pdpDecision  — response van PDP /decide (allowed=true)
 * @param {string} rawJwt       — origineel Bearer token (voor aud/sub)
 * @returns {string}             — JSON-string voor de 'claims' header
 */
function buildClaimsHeader(pdpDecision, rawJwt) {
  // Decodeer outer JWT payload (geen verificatie — PEP deed dat al via PDP)
  let outerPayload = {};
  try {
    const token = rawJwt.startsWith('Bearer ') ? rawJwt.slice(7) : rawJwt;
    const parts  = token.split('.');
    if (parts.length >= 2) {
      outerPayload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    }
  } catch {
    // Geen outer payload beschikbaar — gebruik enkel PDP-beslissing
  }

  // Bouw claims object op conform specs §4 voorbeeld
  const claims = {
    iss:     outerPayload.iss  || 'auth.nid',
    sub:     pdpDecision.partij_id || outerPayload.sub || null,
    aud:     outerPayload.aud  || null,
    scopes:  pdpDecision.scopes || outerPayload.scopes || [],
    rol:     pdpDecision.rol   || null,
  };

  // Actor-claim (act) indien aanwezig (delegatie/impersonatie)
  if (pdpDecision.act || outerPayload.act) {
    claims.act = pdpDecision.act || outerPayload.act;
  }

  // Partij-identificatie
  if (pdpDecision.uzovi)    claims.uzovi    = pdpDecision.uzovi;
  if (pdpDecision.agb_code) claims.agb_code = pdpDecision.agb_code;

  // consent_id indien aanwezig (RFC0014)
  if (pdpDecision.consent_id || outerPayload.consent_id) {
    claims.consent_id = pdpDecision.consent_id || outerPayload.consent_id;
  }

  return JSON.stringify(claims);
}

module.exports = { buildClaimsHeader };
