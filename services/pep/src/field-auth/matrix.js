'use strict';
/**
 * field-auth/matrix.js — Veldniveau-autorisatiematrix
 *
 * Bron:
 *   Bemiddelingsregister autorisatiematrix v1.1 (29-01-2026)
 *   Indicatieregister autorisatiematrix v1.2 (29-01-2026)
 *
 * Structuur: registerNaam → { veldNaam: toegestaneRollen[] }
 *   - allowedRoles aanwezig + leeg array  = niemand mag dit veld opvragen
 *   - allowedRoles aanwezig + gevuld      = alleen deze rollen zijn toegestaan
 *   - veldNaam afwezig in matrix          = alle rollen zijn toegestaan
 *
 * Veldnamen moeten uniek zijn binnen hun register voor flat-name matching.
 * Velden waarvan de naam in meerdere typen voorkomt (bijv. vaststellingMoment
 * in zowel Bemiddelingspecificatie als Overdracht) staan NIET in de matrix
 * wanneer de restricties per type verschillen; de beveiliging voor zulke typen
 * vindt dan plaats op operatieniveau in OPA.
 *
 * Systeemrollen (PIP) vallen buiten de matrix: die bypassen de veldcheck.
 *
 * Uitbreiding: voeg toekomstige IR-restricties toe in indicatieregister{}.
 */

// ─── Veldrestricties per register ────────────────────────────────────────────

/**
 * Bemiddelingsregister — bron: autorisatiematrix v1.1
 *
 * Per entiteit:
 *
 * Bemiddeling (BRA0011/BRA0014 — CIZ beperking)
 *   CIZ mag UITSLUITEND: wlzIndicatieID + verantwoordelijkZorgkantoor (BRA0011)
 *   en bemiddelingID + wlzIndicatieID (BRA0014, met
 *   Bemiddelingspecificatie.uitvoerendZorgkantoor: niet in deze matrix, alle rollen)
 *   Alle andere Bemiddeling-velden: ZA + ZK only.
 *   Velden met unieke naam (geen false positives):
 *     bemiddelingID, verantwoordelijkheidIngangsdatum, verantwoordelijkheidEinddatum
 *   Velden die CIZ WEL mag zien (niet in matrix = alle rollen):
 *     wlzIndicatieID, verantwoordelijkZorgkantoor
 *   NB: verantwoordelijkZorgkantoor komt ook voor in Overdracht (ZK-only),
 *     maar die restricties per type worden afgedwongen via OPA operatieniveau.
 *
 * Bemiddelingspecificatie.pgbPercentage
 *   ZK: R (BRA0006, BRA0007)   ZA: - (BRA0001, BRA0002)   CIZ: -
 *
 * Overdracht (alle velden)
 *   ZK: R (BRA0010)   ZA: -   CIZ: -
 *   Velden met unieke naam (geen false positives):
 *     overdrachtID, overdrachtDatum, verhuisDatum
 *   Velden met ambigu naam (ook in andere typen → niet beperkt hier):
 *     vaststellingMoment (ook in Bemiddelingspecificatie — ZA mag dat)
 *     verantwoordelijkZorgkantoor (ook in Bemiddeling — ZA/CIZ mag dat)
 *   Overdracht-entiteit is al geblokt op operatieniveau in OPA (BRA0010 ZK-only).
 *
 * Overdrachtspecificatie (alle velden)
 *   ZK: R (BRA0010)   ZA: -   CIZ: -
 *   Alle veldnamen zijn uniek.
 */
const BEMIDDELINGSREGISTER = {
  // ── Bemiddeling — BRA0011: CIZ mag alleen wlzIndicatieID + verantwoordelijkZK
  bemiddelingID:                    ['ZORGAANBIEDER', 'ZORGKANTOOR', 'CIZ'],  // BRA0014: CIZ R (BRA0011: CIZ -)
  verantwoordelijkheidIngangsdatum: ['ZORGAANBIEDER', 'ZORGKANTOOR'],  // BRA0011: CIZ -
  verantwoordelijkheidEinddatum:    ['ZORGAANBIEDER', 'ZORGKANTOOR'],  // BRA0011: CIZ -
  // wlzIndicatieID: niet in matrix → alle rollen (incl. CIZ) mogen dit veld
  // verantwoordelijkZorgkantoor: niet in matrix → ambigu (Bemiddeling + Overdracht)

  // ── Bemiddelingspecificatie ───────────────────────────────────────────────
  pgbPercentage:                    ['ZORGKANTOOR'],   // BRA: ZK R / ZA - / CIZ -

  // ── Overdracht (unieke veldnamen) ─────────────────────────────────────────
  overdrachtID:                     ['ZORGKANTOOR'],   // BRA0010: ZK R / ZA - / CIZ -
  overdrachtDatum:                  ['ZORGKANTOOR'],   // BRA0010: ZK R / ZA - / CIZ -
  verhuisDatum:                     ['ZORGKANTOOR'],   // BRA0010: ZK R / ZA - / CIZ -

  // ── Overdrachtspecificatie ────────────────────────────────────────────────
  overdrachtspecificatieID:         ['ZORGKANTOOR'],   // BRA0010: ZK R / ZA - / CIZ -
  leveringsstatus:                  ['ZORGKANTOOR'],   // BRA0010: ZK R / ZA - / CIZ -
  leveringsstatusClassificatie:     ['ZORGKANTOOR'],   // BRA0010: ZK R / ZA - / CIZ -
  oorspronkelijkeToewijzingEinddatum: ['ZORGKANTOOR'], // BRA0010: ZK R / ZA - / CIZ -
};

/**
 * Indicatieregister — bron: autorisatiematrix v1.2
 *
 * Alle velden toegankelijk voor alle rollen (IRA0001–IRA0004 matrix: alle R).
 * Geen restricties. Object is leeg maar aanwezig voor uitbreidbaarheid.
 */
const INDICATIEREGISTER = {
  // Geen restricties — alle velden R voor alle rollen
};

/**
 * Leveringsregister — bron: autorisatiematrix v1.0-rc1 (29-01-2026)
 *
 * Beide rollen (ZK + ZA) kunnen elk veldnaam opvragen onder minstens één
 * LRA-regel. De entiteitniveau-restricties (Verzoek/VerzoekAanbieder verboden
 * bij LRA0001/0002/0004/0005, Leveringperiode etc. verboden bij LRA0003/0006)
 * worden afgedwongen door OPA AST deny checks in leveringsregister.rego.
 * Geen veldniveau-restricties nodig in de PEP matrix.
 */
const LEVERINGSREGISTER = {
  // Geen restricties — OPA AST deny checks handhaven entiteitniveau-autorisatie
};

// ─── Systeemrollen — bypass veldcheck ────────────────────────────────────────
const SYSTEM_ROLES = new Set(['PIP', 'BRONHOUDER']);

// ─── Matrix-index ─────────────────────────────────────────────────────────────
const MATRIX = {
  bemiddelingsregister: BEMIDDELINGSREGISTER,
  indicatieregister:    INDICATIEREGISTER,
  leveringsregister:    LEVERINGSREGISTER,
};

// ─── Check-functie ───────────────────────────────────────────────────────────

/**
 * Controleer of een rol alle gevraagde velden mag opvragen.
 *
 * @param {string}      register  — 'bemiddelingsregister' | 'indicatieregister'
 * @param {Set<string>} fields    — veldnamen uit GQL-query (via extractFieldNames)
 * @param {string}      rol       — actorrol uit JWT (ZORGKANTOOR / ZORGAANBIEDER / CIZ)
 * @returns {{ allowed: boolean, forbidden: string[] }}
 */
function checkFieldAuthorization(register, fields, rol) {
  if (SYSTEM_ROLES.has(rol)) {
    return { allowed: true, forbidden: [] };
  }

  const restrictions = MATRIX[register];
  if (!restrictions) {
    return { allowed: true, forbidden: [] };
  }

  const forbidden = [];
  for (const field of fields) {
    const allowedRoles = restrictions[field];
    if (allowedRoles !== undefined && !allowedRoles.includes(rol)) {
      forbidden.push(field);
    }
  }

  return {
    allowed: forbidden.length === 0,
    forbidden,
  };
}

module.exports = { checkFieldAuthorization };
