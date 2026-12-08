// ═══════════════════════════════════════════════════════════════════
// flow-s2.js — S2 · Gewijzigde toewijzing (Laag-2-bedrijfssituatie) (ITEM-0083)
// ───────────────────────────────────────────────────────────────────
// Tweede Laag-2-bedrijfssituatie in de flow-test-engine. Bundelt twee
// notificatie-atomen (Laag 1):
//
//   1. A-BEMSPEC-GEWIJZIGD — trigger GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_
//                            ZORGAANBIEDER
//                            → raadplegingen QBR-0001-ZA, QBR-0003/0002-ZA,
//                              QIR-0002-ZA (hergebruikt uit flow-za-02).
//   2. A-REGIEH-GEWIJZIGD   — trigger GEWIJZIGDE_REGIEHOUDER_ZORGAANBIEDER
//                            → raadpleging QBR-0009-ZAr (uit flow-za-05).
//
// Symmetrisch aan S1 (flow-s1.js): identiek `triggers[]`-patroon, identiek
// tijdvenster (15000 ms voor twee volledige trigger-cycli), zelfde
// casus 01A + eigen AGB 09090001 (Dennenrust).
//
// Ketentest-verankering: S2 ≈ SC1-019 / SC6-007 (docs/opvang-modus/
// ketentest-analyse-za.md, 2026-07-09).
//
// Spec-conformantie (geverifieerd 2026-07-09):
//   - iwlz-specs/bemiddelingsregister-1/graphql/notificaties/
//     GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER.md
//   - iwlz-specs/bemiddelingsregister-1/graphql/notificaties/
//     GEWIJZIGDE_REGIEHOUDER_ZORGAANBIEDER.md
//   - flow-za-02.js (raadpleeg-stappen) + flow-za-05.js (atoom-entry)
// ═══════════════════════════════════════════════════════════════════

'use strict';

const flowZa02 = require('./flow-za-02');
const flowZa05 = require('./flow-za-05');

// Trigger-entry voor A-BEMSPEC-GEWIJZIGD — hergebruikt de drie raadplegingen
// van FLOW-ZA-02 zonder duplicatie. Als de FLOW-ZA-02-spec later wijzigt,
// landt die verandering automatisch ook in S2 (spec-drift-guard).
function bemspecAtoomEntry() {
  const za02 = flowZa02.definitie();
  return {
    trigger:        za02.trigger,
    recordIdPrefix: 'Bemiddelingspecificatie',
    verwachteRaadplegingen: za02.verwachteRaadplegingen,
  };
}

// ITEM-0099 fase 2a — parametriseerbaar op casus/AGB (default = 01A / 09090001).
// Zelfde motivatie als S1: `bemspecAtoomEntry()` en `flowZa05.atoomEntry()`
// leveren casus-agnostische query-metadata; de casus-specifieke UUID's komen
// tijdens de run uit `runner.bouwFixtureData`. Interne aanroepen blijven
// zonder args (default).
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S2-GEWIJZIGDE-TOEWIJZING',
    beschrijving:  'Gewijzigde toewijzing',
    fixtureRef,
    lrAfhankelijk: false,
    virtueleZaAgb,
    volgorde:      'strikt',
    // Zelfde tijdvenster-motivatie als S1: één gedeeld budget voor twee
    // trigger-cycli (bemspec + regiehouder) inclusief echte netwerkrondtripjes
    // en leverancier-verwerkingstijd. 15 s is reëel als bovengrens.
    tijdvensterMs: 15000,
    triggers: [
      bemspecAtoomEntry(),
      // ITEM-0105 AC-10 — regiehouder-atoom is OPTIONEEL.
      // Zelfde spec-grondslag als S1 (UCBR-0009 "kan raadplegen" +
      // precondition regierol). `optioneel: true` op Laag-2, niet in
      // `atoomEntry()` zelf.
      { ...flowZa05.atoomEntry(), optioneel: true },
    ],
  };
}

module.exports = {
  definitie,
  bemspecAtoomEntry,
};
