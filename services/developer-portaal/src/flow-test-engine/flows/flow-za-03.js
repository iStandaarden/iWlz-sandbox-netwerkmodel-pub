// ═══════════════════════════════════════════════════════════════════
// flow-za-03.js — Verwijderde bemiddelingspecificatie (ITEM-0073 AC-16)
// ───────────────────────────────────────────────────────────────────
// FLOW-ZA-03: sandbox triggert VERWIJDERDE_BEMIDDELINGSPECIFICATIE_
// ZORGAANBIEDER; er wordt GEEN vervolgraadpleging verwacht (informerende
// notificatie conform Notificeren-en-Melden §207). PASS = ack HTTP 200
// binnen tijdvenster EN 0 raadpleeg-stappen uitgevoerd.
//
// De fixture-ref '01A' verwijst naar een bestaand record — de spec
// valideert ack, niet data-integriteit bij verwijdering; hergebruik van
// een bestaande casus houdt de test-set eenvoudig.
// ═══════════════════════════════════════════════════════════════════

'use strict';

function definitie() {
  return {
    id:            'FLOW-ZA-03',
    beschrijving:  'Direct opname bij voorkeuraanbieder: toewijzing ingetrokken',
    trigger:       'VERWIJDERDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
    fixtureRef:    '01A',
    lrAfhankelijk: false,
    virtueleZaAgb: '09090001',
    verwachteRaadplegingen: [],
    // ITEM-0083 (Optie A) — interne bouwsteen; wordt via S3 aan de
    // leverancier getoond.
    intern:        true,
  };
}

module.exports = { definitie };
