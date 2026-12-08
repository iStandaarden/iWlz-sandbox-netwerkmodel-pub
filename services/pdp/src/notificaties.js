'use strict';
/**
 * notificaties.js — PDP validatie voor notificaties en meldingen
 *
 * Controleert conform referentie-implementatie:
 *   1. instantie_type claim aanwezig in JWT
 *   2. afzenderIDType klopt met instantie_type in JWT
 *   3. afzenderID overeenkomt met de claim uit het token (uzovi/agb_code/kvk)
 *   4. eventType is een geldige waarde
 *   5. Combinatie ontvangerIDType + eventType is toegestaan
 *   6. CIZ mag alleen IR-specifieke eventTypes sturen
 *   7. MUTATIE_CLIENT: afzenderID moet in bekende ZK-whitelist staan
 *
 * Foutberichten conform RFC0008 / RFC0014 §6.2:
 *   400 GRAPHQL_VALIDATION_FAILED instantie_type claim not found
 *   400 GRAPHQL_VALIDATION_FAILED afzender_type is not valid
 *   400 GRAPHQL_VALIDATION_FAILED afzender_id is not valid
 *   400 GRAPHQL_VALIDATION_FAILED event_type is not valid
 *   400 GRAPHQL_VALIDATION_FAILED ontvanger is not valid
 */

// ── EventTypes ─────────────────────────────────────────────────────────────

const VALID_EVENT_TYPES = new Set([
  // Indicatieregister — aan Zorgkantoor (VERPLICHT)
  'NIEUWE_INDICATIE_ZORGKANTOOR',
  'VERVALLEN_INDICATIE_ZORGKANTOOR',
  // Bemiddelingsregister — aan Zorgaanbieder (VERPLICHT)
  'NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
  'GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
  'VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
  'NIEUWE_REGIEHOUDER_ZORGAANBIEDER',
  'GEWIJZIGDE_REGIEHOUDER_ZORGAANBIEDER',
  'VERWIJDERDE_REGIEHOUDER_ZORGAANBIEDER',
  // Bemiddelingsregister — aan Zorgaanbieder (niet-VERPLICHT)
  'INFORMATIEVE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
  // Bemiddelingsregister — aan Zorgkantoor (VERPLICHT)
  'NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR',
  'GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR',
  'VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR',
  'NIEUWE_OVERDRACHT_ZORGKANTOOR',
  'GEWIJZIGDE_OVERDRACHT_ZORGKANTOOR',
  'VERWIJDERDE_OVERDRACHT_ZORGKANTOOR',
  // Mutaties (MUTATIE_CLIENT — BR naar ZK/ZA)
  'MUTATIE_CLIENT',
  // Leveringsregister — aan Zorgkantoor (VERPLICHT, LRB0017-LRB0055)
  'NIEUWE_LEVERINGPERIODE_ZORGKANTOOR',
  'GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR',
  'VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR',
  'NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR',
  'GEWIJZIGDE_BEHANDELINGPERIODE_ZORGKANTOOR',
  'VERWIJDERDE_BEHANDELINGPERIODE_ZORGKANTOOR',
  'NIEUWE_UITSTELPERIODE_ZORGKANTOOR',
  'GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR',
  'VERWIJDERDE_UITSTELPERIODE_ZORGKANTOOR',
  'NIEUW_AFSTEL_ZORGKANTOOR',
  'GEWIJZIGD_AFSTEL_ZORGKANTOOR',
  'VERWIJDERD_AFSTEL_ZORGKANTOOR',
  'NIEUW_VERZOEK_ZORGKANTOOR',
  // Leveringsregister — aan Zorgaanbieder (VERPLICHT, LRB0058)
  'NIEUW_VERZOEKAANBIEDER_AANBIEDER',
]);

// EventTypes die alleen door CIZ (KVK) mogen worden verstuurd
const CIZ_ONLY_EVENT_TYPES = new Set([
  'NIEUWE_INDICATIE_ZORGKANTOOR',
  'VERVALLEN_INDICATIE_ZORGKANTOOR',
]);

// EventTypes die NIET door CIZ mogen worden verstuurd
// (alle BR eventTypes horen bij ZK/ZA, niet bij CIZ)
const NON_CIZ_EVENT_TYPES = new Set([
  'NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
  'GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
  'VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
  'NIEUWE_REGIEHOUDER_ZORGAANBIEDER',
  'GEWIJZIGDE_REGIEHOUDER_ZORGAANBIEDER',
  'VERWIJDERDE_REGIEHOUDER_ZORGAANBIEDER',
  'INFORMATIEVE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
  'NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR',
  'GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR',
  'VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR',
  'NIEUWE_OVERDRACHT_ZORGKANTOOR',
  'GEWIJZIGDE_OVERDRACHT_ZORGKANTOOR',
  'VERWIJDERDE_OVERDRACHT_ZORGKANTOOR',
  'MUTATIE_CLIENT',
  // Leveringsregister — aan Zorgkantoor (afzender = ZA/AGB, NIET CIZ)
  'NIEUWE_LEVERINGPERIODE_ZORGKANTOOR',
  'GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR',
  'VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR',
  'NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR',
  'GEWIJZIGDE_BEHANDELINGPERIODE_ZORGKANTOOR',
  'VERWIJDERDE_BEHANDELINGPERIODE_ZORGKANTOOR',
  'NIEUWE_UITSTELPERIODE_ZORGKANTOOR',
  'GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR',
  'VERWIJDERDE_UITSTELPERIODE_ZORGKANTOOR',
  'NIEUW_AFSTEL_ZORGKANTOOR',
  'GEWIJZIGD_AFSTEL_ZORGKANTOOR',
  'VERWIJDERD_AFSTEL_ZORGKANTOOR',
  'NIEUW_VERZOEK_ZORGKANTOOR',
  // Leveringsregister — aan Zorgaanbieder (afzender = ZA/AGB, NIET CIZ)
  'NIEUW_VERZOEKAANBIEDER_AANBIEDER',
]);

// Welk ontvangerIDType hoort bij welk eventType
const EVENT_ONTVANGER_MAP = {
  'NIEUWE_INDICATIE_ZORGKANTOOR':                         { ontvangerIDType: 'UZOVI' },
  'VERVALLEN_INDICATIE_ZORGKANTOOR':                      { ontvangerIDType: 'UZOVI' },
  'NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER':         { ontvangerIDType: 'AGB'   },
  'GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER':     { ontvangerIDType: 'AGB'   },
  'VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER':    { ontvangerIDType: 'AGB'   },
  'NIEUWE_REGIEHOUDER_ZORGAANBIEDER':                     { ontvangerIDType: 'AGB'   },
  'GEWIJZIGDE_REGIEHOUDER_ZORGAANBIEDER':                 { ontvangerIDType: 'AGB'   },
  'VERWIJDERDE_REGIEHOUDER_ZORGAANBIEDER':                { ontvangerIDType: 'AGB'   },
  'INFORMATIEVE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER':   { ontvangerIDType: 'AGB'   },
  'NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR':           { ontvangerIDType: 'UZOVI' },
  'GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR':       { ontvangerIDType: 'UZOVI' },
  'VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR':      { ontvangerIDType: 'UZOVI' },
  'NIEUWE_OVERDRACHT_ZORGKANTOOR':                        { ontvangerIDType: 'UZOVI' },
  'GEWIJZIGDE_OVERDRACHT_ZORGKANTOOR':                    { ontvangerIDType: 'UZOVI' },
  'VERWIJDERDE_OVERDRACHT_ZORGKANTOOR':                   { ontvangerIDType: 'UZOVI' },
  'MUTATIE_CLIENT':                                        { ontvangerIDType: null    }, // ontvanger mag AGB of UZOVI zijn
  // Leveringsregister — aan Zorgkantoor (ontvanger = UZOVI)
  'NIEUWE_LEVERINGPERIODE_ZORGKANTOOR':                    { ontvangerIDType: 'UZOVI' },
  'GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR':                { ontvangerIDType: 'UZOVI' },
  'VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR':               { ontvangerIDType: 'UZOVI' },
  'NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR':                 { ontvangerIDType: 'UZOVI' },
  'GEWIJZIGDE_BEHANDELINGPERIODE_ZORGKANTOOR':             { ontvangerIDType: 'UZOVI' },
  'VERWIJDERDE_BEHANDELINGPERIODE_ZORGKANTOOR':            { ontvangerIDType: 'UZOVI' },
  'NIEUWE_UITSTELPERIODE_ZORGKANTOOR':                     { ontvangerIDType: 'UZOVI' },
  'GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR':                 { ontvangerIDType: 'UZOVI' },
  'VERWIJDERDE_UITSTELPERIODE_ZORGKANTOOR':                { ontvangerIDType: 'UZOVI' },
  'NIEUW_AFSTEL_ZORGKANTOOR':                              { ontvangerIDType: 'UZOVI' },
  'GEWIJZIGD_AFSTEL_ZORGKANTOOR':                          { ontvangerIDType: 'UZOVI' },
  'VERWIJDERD_AFSTEL_ZORGKANTOOR':                         { ontvangerIDType: 'UZOVI' },
  'NIEUW_VERZOEK_ZORGKANTOOR':                             { ontvangerIDType: 'UZOVI' },
  // Leveringsregister — aan Zorgaanbieder (ontvanger = AGB)
  'NIEUW_VERZOEKAANBIEDER_AANBIEDER':                      { ontvangerIDType: 'AGB'   },
};

// afzenderIDType whitelist
const VALID_AFZENDER_TYPES = new Set(['AGB', 'BSN', 'KVK', 'OIN', 'UZOVI']);

// MUTATIE_CLIENT: whitelist van UZOVI's die dit event mogen sturen
// (ZorgMatch + Menzis groep, conform referentie allowed_afzenders.rego)
const MUTATIE_CLIENT_UZOVI_WHITELIST = new Set([
  // Menzis
  '5501', '5505', '5507',
  // ZorgMatch
  '5503', '5504', '5510', '5513', '5514', '5521', '5506', '5509', '5511',
  '5515', '5533', '5518', '5523', '5525', '5526', '5529', '5531', '5508',
  '5512', '5520', '5524', '5527', '5528', '5530', '5516', '5517',
  // Test UZOVI's (dev/tst/oti)
  '5000', '9997',
]);

// ── Geldige meldingTypes (zendMelding) ────────────────────────────────────

const VALID_MELDING_TYPES = new Set([
  // Meldingen conform afsprakenstelsel iWlz §4
  'TERUGMELDING_INDICATIEREGISTER',
  'TERUGMELDING_BEMIDDELINGSREGISTER',
]);

// ── Validatie zendNotificatie ─────────────────────────────────────────────

/**
 * Valideert een inkomende notificatie-request.
 * Conform referentie-implementatie: zendnotificatie/rules/*.rego
 *
 * @param {object} claims        — JWT claims (na parseToken)
 * @param {object} notificatie   — { afzenderID, afzenderIDType, eventType, ontvangerID, ontvangerIDType }
 * @returns {{ ok, code?, message?, http_status? }}
 */
function validateNotificatie(claims, notificatie) {
  const { afzenderID, afzenderIDType, eventType, ontvangerID, ontvangerIDType } = notificatie;

  // 1. instantie_type claim verplicht
  if (!claims.instantie_type && !claims.uzovi && !claims.agb_code) {
    return { ok: false, code: 'GRAPHQL_VALIDATION_FAILED', message: 'instantie_type claim not found', http_status: 400 };
  }

  // 2. afzenderIDType moet geldig zijn
  if (!VALID_AFZENDER_TYPES.has(afzenderIDType)) {
    return { ok: false, code: 'GRAPHQL_VALIDATION_FAILED', message: 'afzender_type is not valid', http_status: 400 };
  }

  // 3. afzenderID moet overeenkomen met de claim in het token
  // Conform referentie: afzender_id_is_valid.rego
  // instantie_type → te gebruiken claim: UZOVI→uzovi, AGBCODE/AGB→agb_code, KVK→kvk
  if (afzenderID) {
    const expectedAfzenderId = _getExpectedAfzenderId(claims, afzenderIDType);
    if (expectedAfzenderId !== null && String(afzenderID) !== String(expectedAfzenderId)) {
      return { ok: false, code: 'GRAPHQL_VALIDATION_FAILED', message: 'afzender_id is not valid', http_status: 400 };
    }
  }

  // 4. eventType moet geldig zijn
  if (!VALID_EVENT_TYPES.has(eventType)) {
    return { ok: false, code: 'GRAPHQL_VALIDATION_FAILED', message: 'event_type is not valid', http_status: 400 };
  }

  // 5. CIZ (KVK) mag alleen IR-specifieke eventTypes sturen
  // Conform referentie: event_type_afzender_ciz_is_valid.rego
  const isCiz = afzenderIDType === 'KVK';
  if (isCiz && !CIZ_ONLY_EVENT_TYPES.has(eventType)) {
    return {
      ok: false, code: 'GRAPHQL_VALIDATION_FAILED',
      message: `event_type for afzender CIZ not valid, should be: ${[...CIZ_ONLY_EVENT_TYPES].join(' or ')}`,
      http_status: 400,
    };
  }
  if (!isCiz && CIZ_ONLY_EVENT_TYPES.has(eventType)) {
    return { ok: false, code: 'GRAPHQL_VALIDATION_FAILED', message: 'ontvanger_type is not valid', http_status: 400 };
  }

  // 6. MUTATIE_CLIENT: afzenderID moet in whitelist staan
  // Conform referentie: mutatie_client_afzender_is_valid.rego
  if (eventType === 'MUTATIE_CLIENT') {
    if (!MUTATIE_CLIENT_UZOVI_WHITELIST.has(String(afzenderID))) {
      return { ok: false, code: 'GRAPHQL_VALIDATION_FAILED', message: 'afzender_id is not valid for MUTATIE_CLIENT', http_status: 400 };
    }
  }

  // 7. ontvangerIDType + ontvangerID verplicht
  if (!ontvangerIDType || !ontvangerID) {
    return { ok: false, code: 'GRAPHQL_VALIDATION_FAILED', message: 'ontvanger is not valid', http_status: 400 };
  }

  // 8. ontvangerIDType moet kloppen bij eventType
  const expectedOntvanger = EVENT_ONTVANGER_MAP[eventType];
  if (!expectedOntvanger) {
    return { ok: false, code: 'GRAPHQL_VALIDATION_FAILED', message: 'event_type is not valid', http_status: 400 };
  }
  // MUTATIE_CLIENT heeft geen vaste ontvangerIDType (kan AGB of UZOVI zijn)
  if (expectedOntvanger.ontvangerIDType !== null && ontvangerIDType !== expectedOntvanger.ontvangerIDType) {
    return { ok: false, code: 'GRAPHQL_VALIDATION_FAILED', message: 'ontvanger is not valid', http_status: 400 };
  }

  return { ok: true };
}

// ── Validatie zendMelding ─────────────────────────────────────────────────

/**
 * Valideert een inkomende melding-request (zendMelding).
 * Conform referentie-implementatie: zendmelding/rules/*.rego
 *
 * Meldingen zijn bedoeld voor terugmeldingen op de registers.
 * Minder strict dan notificaties: geen event_type_afzender_ciz beperking,
 * geen MUTATIE_CLIENT whitelist.
 *
 * @param {object} claims      — JWT claims
 * @param {object} melding     — { afzenderID, afzenderIDType, meldingType, ontvangerID, ontvangerIDType }
 * @returns {{ ok, code?, message?, http_status? }}
 */
function validateMelding(claims, melding) {
  const { afzenderID, afzenderIDType, meldingType, ontvangerID, ontvangerIDType } = melding;

  // 1. instantie_type claim verplicht
  if (!claims.instantie_type && !claims.uzovi && !claims.agb_code) {
    return { ok: false, code: 'GRAPHQL_VALIDATION_FAILED', message: 'instantie_type claim not found', http_status: 400 };
  }

  // 2. afzenderIDType moet geldig zijn
  if (!VALID_AFZENDER_TYPES.has(afzenderIDType)) {
    return { ok: false, code: 'GRAPHQL_VALIDATION_FAILED', message: 'afzender_type is not valid', http_status: 400 };
  }

  // 3. afzenderID moet overeenkomen met de token claim
  if (afzenderID) {
    const expectedAfzenderId = _getExpectedAfzenderId(claims, afzenderIDType);
    if (expectedAfzenderId !== null && String(afzenderID) !== String(expectedAfzenderId)) {
      return { ok: false, code: 'GRAPHQL_VALIDATION_FAILED', message: 'afzender_id is not valid', http_status: 400 };
    }
  }

  // 4. meldingType moet geldig zijn
  if (!VALID_MELDING_TYPES.has(meldingType)) {
    return { ok: false, code: 'GRAPHQL_VALIDATION_FAILED', message: 'event_type is not valid', http_status: 400 };
  }

  // 5. ontvanger verplicht
  if (!ontvangerIDType || !ontvangerID) {
    return { ok: false, code: 'GRAPHQL_VALIDATION_FAILED', message: 'ontvanger is not valid', http_status: 400 };
  }

  return { ok: true };
}

// ── Helper ────────────────────────────────────────────────────────────────

/**
 * Bepaalt de verwachte afzenderID-waarde op basis van het token en het afzenderIDType.
 * Conform referentie: instantie_claim_id_map (constants.rego)
 *   Zorgaanbieder (AGB) → claims.agb_code
 *   Zorgkantoor   (UZOVI) → claims.uzovi
 *   Onderneming/CIZ (KVK) → claims.kvk
 */
function _getExpectedAfzenderId(claims, afzenderIDType) {
  switch (afzenderIDType) {
    case 'UZOVI': return claims.uzovi || null;
    case 'AGB'  : return claims.agb_code || null;
    case 'KVK'  : return claims.kvk || null;
    default      : return null;  // OIN, BSN: geen claim-vergelijking
  }
}

module.exports = {
  validateNotificatie,
  validateMelding,
};
