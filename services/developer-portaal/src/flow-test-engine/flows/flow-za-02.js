// ═══════════════════════════════════════════════════════════════════
// flow-za-02.js — Gewijzigde bemiddelingspecificatie (ITEM-0075)
// ───────────────────────────────────────────────────────────────────
// FLOW-ZA-02: sandbox triggert GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_
// ZORGAANBIEDER; de virtuele ZA doorloopt exact dezelfde drie
// raadplegingen als FLOW-ZA-01 (NIEUWE_...), omdat de notificatie-
// payload voor beide event-types dezelfde `bemiddelingspecificatieID`
// bevat en de raadpleegketen (QBR-0001-ZA → QBR-0003-ZA|QBR-0002-ZA
// → QIR-0002-ZA) architectureel identiek is. Alleen de trigger-
// constante verschilt.
//
// Bronnen (verifieerd tegen iwlz-specs/):
//   - iwlz-specs/bemiddelingsregister-1/graphql/notificaties/
//     GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER.md
//     (trigger-constante letterlijk; recordID vorm
//     "Bemiddelingspecificatie/{bemiddelingspecificatieID}")
//   - iwlz-specs/bemiddelingsregister-1/raadplegen/use-cases/UCBR-0001.md
//   - iwlz-specs/bemiddelingsregister-1/raadplegen/use-cases/UCBR-0002_3.md
//   - iwlz-specs/indicatieregister-2/raadplegen/use-cases/UCIR-0002.md
//
// Query-templates en varianteKiezer worden hergebruikt uit
// flow-za-01.js om drift tussen de twee flows te voorkomen: als een
// spec-update de QBR/QIR-templates raakt, beide varianten profiteren
// automatisch.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const za01 = require('./flow-za-01');

function definitie() {
  // ITEM-0083: hergebruik de complete raadplegingen-lijst van FLOW-ZA-01
  // (spec-drift-guard). Het enige verschil tussen FLOW-ZA-01 en FLOW-ZA-02
  // is de trigger-constante; de drie raadplegingen (QBR-0001, QBR-0003|0002,
  // QIR-0002) zijn architectureel identiek. Door de raadplegingen niet te
  // dupliceren erft FLOW-ZA-02 automatisch alle opvang-contract-velden
  // (correlatieVar, variantHerkenner) mee — die eerder ontbraken en de
  // S2-opvang deden falen op stap 1 met "Kan correlatieWaarde voor
  // 'undefined' niet bepalen".
  const raadplegingen = za01.definitie().verwachteRaadplegingen;
  return {
    id:            'FLOW-ZA-02',
    beschrijving:  'Direct opname bij voorkeuraanbieder: gewijzigde toewijzing',
    trigger:       'GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
    fixtureRef:    '01A',
    lrAfhankelijk: false,
    virtueleZaAgb: '09090001',
    // ITEM-0077 — opvang-contract: volgorde strikt (idem FLOW-ZA-01).
    volgorde:      'strikt',
    // ITEM-0083 (Optie A) — interne bouwsteen; wordt via S2 aan de
    // leverancier getoond. Blijft direct aanroepbaar via /api/opvang/run
    // (regressie-gate C-1).
    intern:        true,
    verwachteRaadplegingen: raadplegingen,
  };
}

module.exports = {
  definitie,
  // Re-exports voor test-symmetrie met flow-za-01 (dezelfde templates).
  QBR_0001_ZA:        za01.QBR_0001_ZA,
  QBR_0002_ZA:        za01.QBR_0002_ZA,
  QBR_0003_ZA:        za01.QBR_0003_ZA,
  QIR_0002_ZA:        za01.QIR_0002_ZA,
  stap2VarianteKiezer: za01.stap2VarianteKiezer,
};
