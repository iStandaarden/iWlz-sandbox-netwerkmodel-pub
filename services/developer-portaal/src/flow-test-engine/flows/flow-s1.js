// ═══════════════════════════════════════════════════════════════════
// flow-s1.js — S1 · Nieuwe toewijzing (Laag-2-bedrijfssituatie) (ITEM-0082)
// ───────────────────────────────────────────────────────────────────
// Eerste Laag-2-bedrijfssituatie in de flow-test-engine. Bundelt twee
// notificatie-atomen (Laag 1):
//
//   1. A-BEMSPEC-NIEUW  — trigger NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER
//                         → raadplegingen QBR-0001-ZA, QBR-0003/0002-ZA, QIR-0002-ZA
//                         (hergebruikt uit flow-za-01)
//   2. A-REGIEH-NIEUW    — trigger NIEUWE_REGIEHOUDER_ZORGAANBIEDER
//                         → raadpleging QBR-0009-ZAr (uit flow-za-04)
//
// De engine ondersteunt dit via het additief `triggers[]`-model: elke entry
// heeft eigen `trigger`, `recordIdPrefix` en `verwachteRaadplegingen`. Runner
// en opvang-runner detecteren `triggers` en itereren; bij afwezigheid van
// `triggers` blijft het bestaande single-trigger-pad ongewijzigd (regressie-
// gate: FLOW-ZA-01/02/03 blijven werken).
//
// Casus 01A + eigen AGB 09090001 (Dennenrust) — de fixture heeft zowel een
// bemiddelingspecificatie- als een regiehouder-record voor deze combinatie.
//
// Analyse-bron: docs/opvang-modus/ketentest-analyse-za.md (2026-07-09).
// PO-refinement: .pipeline/backlog/ITEM-0082-*.md sectie 3.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const flowZa01 = require('./flow-za-01');
const flowZa04 = require('./flow-za-04');

// Trigger-entry voor A-BEMSPEC-NIEUW — hergebruikt de drie raadplegingen van
// FLOW-ZA-01 zonder duplicatie. Als de FLOW-ZA-01-spec later wijzigt (bv. een
// nieuwe variant op stap 2), landt die verandering automatisch ook in S1.
function bemspecAtoomEntry() {
  const za01 = flowZa01.definitie();
  return {
    trigger:        za01.trigger,
    recordIdPrefix: 'Bemiddelingspecificatie',
    verwachteRaadplegingen: za01.verwachteRaadplegingen,
  };
}

// ITEM-0099 fase 2a — parametriseerbaar op casus/AGB (default = 01A / 09090001).
// De atoom-hergebruik-aanroepen hierboven (`bemspecAtoomEntry` en
// `flowZa04.atoomEntry()`) blijven op default: de za-flows leveren pure
// query-metadata (queryId, template, verplichte-variabelen, chain-configuratie)
// die casus-agnostisch is. De casus-specifieke waarden (bemspec-UUID,
// regiehouder-UUID, wlzIndicatie-UUID) worden per-run door
// `runner.bouwFixtureData(ctx.fixtures, flow.fixtureRef, flow.virtueleZaAgb)`
// samengesteld en via `fixtureVarsVoorStap` in de stap-variabelen gezet.
// Zo werkt S1 zonder verdere aanpassing voor iedere casus die BR-fixtures
// heeft voor de gekozen AGB.
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S1-NIEUWE-TOEWIJZING',
    beschrijving:  'Nieuwe toewijzing',
    fixtureRef,
    lrAfhankelijk: false,
    virtueleZaAgb,
    volgorde:      'strikt',
    // ITEM-0082 AC-4c — één gedeeld tijdvenster-budget voor alle triggers +
    // stappen. Twee volledige cycli (trigger + ack + 3 stappen, trigger + ack
    // + 1 stap) vergen bij opvang-modus (echte netwerkrondtripjes + leverancier-
    // verwerkingstijd) meer dan de default van 5000 ms. 15 s is reëel als
    // bovengrens; in gefaked-modus ruim voldoende.
    tijdvensterMs: 15000,
    triggers: [
      bemspecAtoomEntry(),
      // ITEM-0105 AC-10 — regiehouder-atoom is OPTIONEEL.
      // Spec-grondslag UCBR-0009: "Op basis van deze notificatie **kan**
      // de zorgaanbieder de informatie in het bemiddelingsregister
      // raadplegen" + precondition "geregistreerd als Coordinator Zorg
      // Thuis of Dossierhouder". De ZA is niet per definitie regiehouder;
      // de trigger wordt in productie alleen verzonden wanneer dat wél
      // zo is. `optioneel: true` staat op Laag-2-niveau (via de spread)
      // en NIET in `atoomEntry()` zelf, zodat het atoom in andere
      // contexten verplicht kan zijn.
      { ...flowZa04.atoomEntry(), optioneel: true },
    ],
  };
}

module.exports = {
  definitie,
  bemspecAtoomEntry,
};
