// ═══════════════════════════════════════════════════════════════════
// flow-s3.js — S3 · Verwijderde toewijzing (Laag-2-bedrijfssituatie) (ITEM-0083)
// ───────────────────────────────────────────────────────────────────
// Derde Laag-2-bedrijfssituatie in de flow-test-engine. Bundelt twee
// PUUR INFORMERENDE notificatie-atomen (Laag 1) — geen vervolgraadplegingen:
//
//   1. A-BEMSPEC-VERWIJDERD — trigger VERWIJDERDE_BEMIDDELINGSPECIFICATIE_
//                             ZORGAANBIEDER, 0 raadplegingen (hergebruikt
//                             uit flow-za-03).
//   2. A-REGIEH-VERWIJDERD   — trigger VERWIJDERDE_REGIEHOUDER_
//                             ZORGAANBIEDER, 0 raadplegingen (uit flow-za-06).
//
// Pass-criterium: beide acks HTTP 200. Geen raadpleeg-stappen in `record.
// stappen`, geen chain-out, geen tijdvenster-relevante wachtcycli.
//
// Ketentest-verankering: S3 ≈ SC1-013 / SC2-025 (docs/opvang-modus/
// ketentest-analyse-za.md, 2026-07-09).
//
// Spec-conformantie (geverifieerd 2026-07-09):
//   - iwlz-specs/bemiddelingsregister-1/graphql/notificaties/
//     VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER.md — informerend
//   - iwlz-specs/bemiddelingsregister-1/graphql/notificaties/
//     VERWIJDERDE_REGIEHOUDER_ZORGAANBIEDER.md — informerend
//   - flow-za-03.js (bemspec-atoom) + flow-za-06.js (regiehouder-atoom)
//
// Engine-mechanisme:
//   - registry.valideerTriggerEntry accepteert `verwachteRaadplegingen: []`
//     (Array.isArray-check zonder niet-leeg-eis).
//   - opvang-runner slaat de stap-lus over bij lege array (for-lus over 0
//     items = 0 iteraties).
//   Geen wijziging aan de engine nodig; alleen de flow-definitie.
//
// Tijdvenster: de default van 5000 ms volstaat (geen wachtcycli op
// raadplegingen); we laten expliciet weg om de default in registry.js te
// gebruiken.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const flowZa03 = require('./flow-za-03');
const flowZa06 = require('./flow-za-06');

// Trigger-entry voor A-BEMSPEC-VERWIJDERD — hergebruikt FLOW-ZA-03.
function bemspecAtoomEntry() {
  const za03 = flowZa03.definitie();
  return {
    trigger:        za03.trigger,
    recordIdPrefix: 'Bemiddelingspecificatie',
    verwachteRaadplegingen: za03.verwachteRaadplegingen, // = []
  };
}

// ITEM-0099 fase 2a — parametriseerbaar op casus/AGB (default = 01A / 09090001).
// S3 heeft twee informerende atomen (0 raadplegingen); de interne
// `bemspecAtoomEntry()` en `flowZa06.atoomEntry()` blijven op default — er
// zijn geen stap-vars om casus-specifiek te maken. De casus bepaalt alleen
// welk BR-record de trigger-payload draagt (via `runner.bouwFixtureData`).
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S3-VERWIJDERDE-TOEWIJZING',
    beschrijving:  'Verwijderde toewijzing',
    fixtureRef,
    lrAfhankelijk: false,
    virtueleZaAgb,
    volgorde:      'strikt',
    triggers: [
      bemspecAtoomEntry(),
      flowZa06.atoomEntry(),
    ],
  };
}

module.exports = {
  definitie,
  bemspecAtoomEntry,
};
