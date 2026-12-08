// ═══════════════════════════════════════════════════════════════════
// flow-za-06.js — Atoom A-REGIEH-VERWIJDERD (ITEM-0083 AC A-2)
// ───────────────────────────────────────────────────────────────────
// Verwijderde Regiehouder → GEEN vervolgraadpleging (puur informerend).
//
// Spec-conformantie (geverifieerd 2026-07-09):
//   - iwlz-specs/bemiddelingsregister-1/graphql/notificaties/
//     VERWIJDERDE_REGIEHOUDER_ZORGAANBIEDER.md — bevat uitsluitend de
//     zin "De zorgaanbieder is daarmee geïnformeerd over de verwijdering
//     van een regierol door het verantwoordelijk zorgkantoor.". Er is
//     GEEN "kan raadplegen"-zin: analoog aan VERWIJDERDE_BEMIDDELING-
//     SPECIFICATIE_ZORGAANBIEDER (FLOW-ZA-03). Dus 0 raadplegingen.
//   - recordID-vorm: `Regiehouder/{regiehouderID}` (zelfde als A-REGIEH-
//     GEWIJZIGD/NIEUW).
//
// De opvang-runner + registry accepteren `verwachteRaadplegingen: []`
// zonder wijziging (zie QA-refinement rapport punt 3): valideerTriggerEntry
// controleert alleen op Array.isArray, niet op niet-leeg; de stap-lus wordt
// bij een lege array simpelweg niet ingegaan. Twee lege atomen in S3
// leveren twee ack-cycli, pass volgt uit beide acks HTTP 200.
// ═══════════════════════════════════════════════════════════════════

'use strict';

function atoomEntry() {
  return {
    trigger:        'VERWIJDERDE_REGIEHOUDER_ZORGAANBIEDER',
    recordIdPrefix: 'Regiehouder',
    verwachteRaadplegingen: [],
  };
}

module.exports = {
  atoomEntry,
};
