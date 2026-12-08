// ═══════════════════════════════════════════════════════════════════
// flow-s4.js — S4 · Informatieve toewijzing (Laag-2-bedrijfssituatie) (ITEM-0085)
// ───────────────────────────────────────────────────────────────────
// Vierde Laag-2-bedrijfssituatie én EERSTE LR-rakende afnemer-situatie
// in de flow-test-engine. In tegenstelling tot S1/S2 bundelt S4 slechts
// één atoom (geen regiehouder-tegenhanger); de SC1-007-analyse bevestigt
// dat ZA(1) — de informatieve ontvanger — geen regiehouder-notificatie
// ontvangt (die gaat naar ZA(2), onderdeel van S1).
//
//   1. A-INFORMATIEF (nieuw atoom, uit flow-za-07):
//      - trigger `INFORMATIEVE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER`
//      - stap 1: QBR-0003-ZA (BR, lrAfhankelijk:false, altijd verplicht)
//      - stap 2: QLR-0001-ZA (LR, lrAfhankelijk:true, LR-schakelaar-conditioneel)
//
// LR-conditie op STAP-niveau (niet flow-niveau):
//   - `flow.lrAfhankelijk: false` — de situatie zelf is altijd user-facing
//     in de conformiteit-launcher, ook bij LR-uit.
//   - `stappen[1].lrAfhankelijk: true` — bij LR-uit slaat de runner (en
//     opvang-runner, AC-4) uitsluitend deze stap over; stap 1 blijft
//     verplicht. Bij LR-aan zijn beide stappen verplicht.
//   Dit is anders dan S7-S9 (bronhouder-situaties) die de HELE situatie
//   verbergen bij LR-uit.
//
// VOORLOPIG-status (UCLR-0001 CAUTION):
//   UCLR-0001 en UCLR-0001-toegangscontrole bevatten een CAUTION-callout
//   "Voor de controle op de toegang van deze query is er een PIP controle
//   nodig. De toets of dit mogelijk met de huidige informatie mogelijk is,
//   moet nog plaatsvinden. De query kan nog wijzigen." Dat raakt ALLEEN de
//   LR-bevraging QLR-0001-ZA — QBR-0003-ZA en de flow zelf zijn NIET
//   voorlopig. Daarom staat `voorlopig: true` op de QLR-0001-ZA-STAP
//   (flow-za-07.js), niet in de flow-naam.
//
// Sandbox-fixture-trick voor casus 01A (motivatie):
//   Spec-strekking: de trigger's recordID is de informatieve (andere ZA's)
//   bemspecID; step 1 QBR-0003-ZA verwacht de EIGEN bemspecID + EIGEN AGB
//   (autorisatie-regel: LRA/BRA vereist self-attestation op instelling).
//   Voor een spec-natural test zouden we een tweede bemspec in casus 01A
//   nodig hebben, met een andere AGB (dan Dennenrust) — dat vereist extra
//   fixture-uitbreiding buiten de scope van dit ticket.
//   Sandbox-oplossing: informatiefBemspecID = ownBemspecID voor casus 01A
//   (`runner.bouwFixtureData` mapt `informatiefBemiddelingspecificatieID`
//   = `bemiddelingspecificatieID`). Zo werken beide stappen op de bestaande
//   01A fixture-set zonder autorisatie-schending en zonder nieuwe records.
//   De LR-fixture bevat al een levering voor casus 01A met dezelfde UUID
//   (`lr.leveringen[0].bemiddelingspecificatieID === 01A-bemspec-UUID`).
//
// Ketentest-verankering: S4 ≈ SC1-007 "Nieuwe Informatieve toewijzing".
//
// Spec-conformantie (geverifieerd 2026-07-10):
//   - iwlz-specs/bemiddelingsregister-1/graphql/notificaties/
//     INFORMATIEVE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER.md
//   - iwlz-specs/leveringsregister-1/graphql/queries/aanbieder/QLR-0001-ZA.md
//   - iwlz-specs/leveringsregister-1/raadplegen/use-cases/UCLR-0001.md
//   - iwlz-specs/leveringsregister-1/regels/autorisatieregel/LRA0005.md
//   - iwlz-specs/bemiddelingsregister-1/graphql/queries/zorgaanbieder/QBR-0003-ZA.md
// ═══════════════════════════════════════════════════════════════════

'use strict';

const flowZa07 = require('./flow-za-07');

// ITEM-0099 fase 2a — parametriseerbaar op casus/AGB (default = 01A / 09090001).
// De interne `flowZa07.atoomEntry()` levert casus-agnostische query-metadata
// (QBR-0003-ZA + QLR-0001-ZA templates); de casus-specifieke UUID's komen
// tijdens de run uit `runner.bouwFixtureData`. Interne aanroep blijft zonder
// args (default).
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S4-INFORMATIEVE-TOEWIJZING',
    beschrijving:  'Informatieve toewijzing',
    fixtureRef,
    // Situatie-niveau: altijd zichtbaar in launcher, óók bij LR-uit.
    // De LR-conditie zit op stap-niveau (flow-za-07.js stap 2).
    lrAfhankelijk: false,
    virtueleZaAgb,
    volgorde:      'strikt',
    // Tijdvenster: één trigger-cyclus (ack) + twee stappen inclusief echte
    // netwerkrondtripjes. Kies dezelfde 15 s als S1/S2 zodat de leverancier
    // consistente budgetten ziet en om safety-marge te houden voor de
    // cross-register LR-call.
    tijdvensterMs: 15000,
    // ITEM-0083 (Optie A) — user-facing situatie in de conformiteit-launcher.
    intern:        false,
    // Enkelvoudig atoom (geen regiehouder-bundel), maar via `triggers[]`
    // geregistreerd — consistent met S1/S2/S3, en zo werken de bestaande
    // runner-/opvang-runner-atomen-loops (die per atoom een payload bouwen
    // via `bouwTriggerPayloadVoorAtoom`) zonder aanpassing.
    //
    // ITEM-0118 (Deel B) — `optioneel: true` op het atoom in de S4-flow
    // (NIET in `flow-za-07.atoomEntry()` zelf, zodat flow-za-07 in andere
    // contexten als standalone verplichte conformiteitsflow blijft werken).
    // Semantiek generiek via het bestaande `atoom.optioneel`-mechanisme in
    // opvang-runner.js (ITEM-0105):
    //   - ACK-timeout op optioneel atoom  → status `neutraal_optioneel`,
    //                                       record.status blijft 'pass'.
    //   - Hit-timeout op stap-niveau     → status `neutraal_optioneel`,
    //                                       record.status blijft 'pass'.
    //   - Non-conforme raadpleging       → NIET afgedekt door optionaliteit
    //                                       (blijft ontvangen_ongeldig/fail).
    //
    // Praktijk-motivatie: S4 raadpleegt UCLR-0001 (levering-status van een
    // informatieve BS van een andere ZA). Een leverancier die deze
    // raadpleging al in een eerdere stap (bv. S1) heeft gedaan hoeft hem
    // niet opnieuw te triggeren — niet-getriggerd = neutraal, niet fail.
    // Zelfde patroon als de regiehouder-atomen in flow-s1.js:79.
    triggers: [
      { ...flowZa07.atoomEntry(), optioneel: true },
    ],
  };
}

module.exports = {
  definitie,
};
