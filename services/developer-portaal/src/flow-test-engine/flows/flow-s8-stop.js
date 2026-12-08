// ═══════════════════════════════════════════════════════════════════
// flow-s8-stop.js — S8-LEVERING-STOP · VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR
// (ITEM-0087 Fase C, informerende situatie)
// ───────────────────────────────────────────────────────────────────
// INFORMEREND (holle pass): de spec-zin voor
// VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR is
//
//   "op de hoogte is van de verwijderde leveringperiode"
//
// (geen "kan raadplegen"). Er is geen vervolg-raadpleging vereist; de
// sandbox valideert alleen dat de notificatie spec-conform ontvangen is.
// Zie architectuurdoc §5.5 (holle pass) en QA-refinement §5.
//
// ITEM-0109 — Deze flow modelleert een record-deletie (VERWIJDERDE), NIET
// een "einde levering". Een einde levering (aanbieder zet einddatum +
// beeindigingReden op de bestaande Leveringperiode, LRG0043) is een
// wijziging → GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR met verplichte
// QLR-0006-ZK raadpleging (S9-LEVERING-GEWIJZIGD, bronhouder). De
// beschrijving is daarom "Verwijderde leveringperiode" — zonder de
// misleidende suffix "(stop levering)".
//
// SCHULD-annotatie (per architectuurdoc §5.5, patroon ITEM-0083):
//   Negatieve tijdvenster-check nog niet geïmplementeerd — de sandbox
//   toetst wel dat er ÉÉN notificatie binnenkomt, maar niet dat er GEEN
//   andere notificatie binnen dat venster mag komen. Volgticket
//   (openstaand: negatieve tijdvenster-check bronhouder-spoor).
//
// Spec-verankering:
//   - iwlz-specs/leveringsregister-1/graphql/notificaties/
//     VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR.md
// ═══════════════════════════════════════════════════════════════════

'use strict';

// ITEM-0099 fase 2a — parametriseerbaar op casus/AGB (default = 01A / 09090001).
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S8-LEVERING-STOP',
    beschrijving:  'Verwijderde leveringperiode',
    fixtureRef,
    lrAfhankelijk: true,
    virtueleZaAgb,
    volgorde:      'strikt',
    tijdvensterMs: 15000,
    intern:        false,
    spoor:         'bronhouder',
    informerend:   true,  // spec-zin "op de hoogte is van" → geen raadpleging
    triggers: [
      {
        trigger:        'VERWIJDERDE_LEVERINGPERIODE_ZORGKANTOOR',
        recordIdPrefix: 'Leveringperiode',
        verwachteRaadplegingen: [],
      },
    ],
    // Geen bronhouderRaadpleging: holle pass.
  };
}

module.exports = { definitie };
