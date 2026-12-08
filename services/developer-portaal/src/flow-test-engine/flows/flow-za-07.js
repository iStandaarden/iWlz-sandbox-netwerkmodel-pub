// ═══════════════════════════════════════════════════════════════════
// flow-za-07.js — Atoom A-INFORMATIEF (ITEM-0085)
// ───────────────────────────────────────────────────────────────────
// Informatieve bemiddelingspecificatie (overlappende BS van een ándere
// zorgaanbieder) → de ontvangende zorgaanbieder raadpleegt vervolgens:
//
//   Stap 1  QBR-0003-ZA (BR)   — eigen bemiddelingspecificatie, altijd
//                                verplicht. `lrAfhankelijk: false`.
//   Stap 2  QLR-0001-ZA (LR)   — levering-status van de informatieve
//                                bemiddelingspecificatie (cross-register
//                                BR→LR). `lrAfhankelijk: true` — bij
//                                LR-uit overgeslagen, bij LR-aan verplicht.
//
// Dit atoom is de bouwsteen voor S4 · Informatieve toewijzing (flow-s4.js)
// en volgt de zelfde `atoomEntry()`-export als flow-za-04/05/06.
//
// Spec-conformantie (geverifieerd 2026-07-10):
//   - iwlz-specs/bemiddelingsregister-1/graphql/notificaties/
//     INFORMATIEVE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER.md
//     (eventType, subject/recordID-vorm; enkelvoudige trigger, geen
//     regiehouder-bundeling voor ZA(1) = informatieve ontvanger.)
//   - iwlz-specs/bemiddelingsregister-1/graphql/queries/zorgaanbieder/
//     QBR-0003-ZA.md — 5 verplichte variabelen. Template hergebruikt uit
//     flow-za-01 (spec-drift-guard: één plek om de template te onderhouden).
//   - iwlz-specs/leveringsregister-1/graphql/queries/aanbieder/
//     QLR-0001-ZA.md — verplichte input `$bemiddelingspecificatieIDInformatief`
//     (LET OP: het informatiemodel gebruikt de spelling zonder trailing 'e';
//     alleen de use-case-beschrijving UCLR-0001 heeft de typo
//     'bemiddelingspecificatieIDInformatieve'. Het .graphql/queries-bestand
//     is leidend per CLAUDE.md hiërarchie hoog → laag.)
//
// UCLR-0001 CAUTION: de toegangscontrole is nog niet formeel getoetst. Dat
// maakt S4 VOORLOPIG (zie flow-s4.js `beschrijving`). Deze atoom-definitie
// codeert niets over de VOORLOPIG-status; die vlag zit op de S4-flow zelf.
//
// Correlatie:
//   Stap 1: correlatieVar `bemiddelingspecificatieID`. Trigger-recordID =
//     `Bemiddelingspecificatie/{informatiefBemspecID}`. De sandbox-fixture-
//     trick maakt informatiefBemspecID gelijk aan de eigen bemspecID van
//     casus 01A (zie flow-s4.js voor motivatie), zodat de vendor's step 1
//     request (met eigen bemspecID + eigen AGB) op de trigger-recordID
//     correleert.
//   Stap 2: correlatieVar `bemiddelingspecificatieIDInformatief`. Trigger-
//     recordID levert het strippen van de `Bemiddelingspecificatie/`-prefix
//     (nieuwe case in opvang-runner.correlatieWaardeVoorStap, AC-5).
// ═══════════════════════════════════════════════════════════════════

'use strict';

const flowZa01 = require('./flow-za-01');

// QBR-0003-ZA hergebruikt uit flow-za-01 (spec-drift-guard). Als de spec
// wijzigt, landt de update op één plek en propageert automatisch naar S4.
const QBR_0003_ZA = flowZa01.QBR_0003_ZA;

// QLR-0001-ZA — LETTERLIJK uit
// iwlz-specs/leveringsregister-1/graphql/queries/aanbieder/QLR-0001-ZA.md.
// Comments verwijderd; variabelenaam `$bemiddelingspecificatieIDInformatief`
// zonder trailing 'e' (het .graphql-bestand is leidend, niet de use-case-
// beschrijving die de typo bevat).
const QLR_0001_ZA = `query Levering(
    $bemiddelingspecificatieIDInformatief: UUID!
) {
    levering(
        where: {
            bemiddelingspecificatieID: {eq: $bemiddelingspecificatieIDInformatief}
        }
    ){
        leveringID
        bemiddelingspecificatieID
        client{
            clientID
            bsn
        }
        leveringperiodes{
            leveringperiodeID
            ingangsdatum
            vaststellingMoment
            sleuteldatum
            einddatum
            beeindigingReden
            aanbiederBestemming
            behandelingperiodes{
                behandelingperiodeID
                ingangsdatum
                einddatum
            }
        }
        uitstelperiodes{
            uitstelperiodeID
            ingangsdatum
            vaststellingMoment
            reden
            leveringsstatus
            leveringsstatusClassificatie
            einddatum
        }
        afstel{
            afstelID
            afsteldatum
            vaststellingMoment
            reden
            aanbiederBestemming
        }
    }
}`;

// Variantdeel van FLOW-ZA-01 stap 2 (QBR-0003-ZA|QBR-0002-ZA), zonder de
// correlatie: die zet atoomEntry hieronder zelf.
function stap2VanZa01() {
  const stap2 = flowZa01.definitie().verwachteRaadplegingen[1];
  const { queryId, register, operatienaam, verplichteVariabelen, queryTemplate,
          varianten, varianteKiezer, variantHerkenner } = stap2;
  return { queryId, register, operatienaam, verplichteVariabelen, queryTemplate,
           varianten, varianteKiezer, variantHerkenner };
}

// Het atoom als trigger-entry-object — direct importeerbaar door de S4-flow
// (flow-s4.js). Analoog aan flow-za-04.atoomEntry().
function atoomEntry() {
  return {
    trigger:        'INFORMATIEVE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
    recordIdPrefix: 'Bemiddelingspecificatie',
    verwachteRaadplegingen: [
      {
        // Stap 1 — QBR-0003-ZA of QBR-0002-ZA (UCBR-0002_3): de overlappende
        // bemiddelingspecificaties bij de eigen bemiddelingspecificatie. Heeft
        // de eigen toewijzing een einddatum, dan QBR-0002-ZA (met
        // $toewijzingEinddatum); anders QBR-0003-ZA. Varianten, kiezer en
        // herkenner zijn die van FLOW-ZA-01 stap 2.
        ...stap2VanZa01(),
        // Stap 1 correleert op de trigger-recordID `Bemiddelingspecificatie/{id}`.
        // Zie flow-s4.js voor sandbox-trick-motivatie (informatiefBemspecID =
        // ownBemspecID voor casus 01A).
        correlatieVar: 'bemiddelingspecificatieID',
        // Expliciet lrAfhankelijk:false — BR-stap is altijd verplicht,
        // ongeacht LR-schakelaar.
        lrAfhankelijk: false,
      },
      {
        // Stap 2 — QLR-0001-ZA: cross-register raadpleging van de
        // levering-status van de informatieve bemiddelingspecificatie.
        // Autorisatie via PDP+PIP (LRA0005); geen `instelling`-parameter,
        // dus autorisatieVar:null (analoog aan QIR-0002-ZA cross-register
        // in FLOW-ZA-01 stap 3).
        queryId:              'QLR-0001-ZA',
        register:             'lr',
        operatienaam:         'Levering',
        verplichteVariabelen: ['bemiddelingspecificatieIDInformatief'],
        autorisatieVar:       null,
        queryTemplate:        QLR_0001_ZA,
        // Stap 2 correleert op de UUID uit de trigger-recordID
        // (`Bemiddelingspecificatie/{informatiefBemspecID}`). De opvang-runner
        // strip de prefix in `correlatieWaardeVoorStap` — nieuwe case toe-
        // gevoegd in ITEM-0085 (AC-5), identiek aan `bemiddelingspecificatieID`.
        correlatieVar: 'bemiddelingspecificatieIDInformatief',
        // KERN VAN ITEM-0085 — deze stap wordt bij LR-uit overgeslagen door
        // zowel de simulatie-runner (bestaande implementatie in runner.js
        // r. 303-309) als de opvang-runner (nieuwe implementatie in
        // opvang-runner.js, AC-4).
        lrAfhankelijk: true,
        // VOORLOPIG-status hoort bij DEZE bevraging, niet bij de flow-naam:
        // UCLR-0001 heeft een CAUTION (PIP-toegangscontrole nog niet getoetst,
        // query kan nog wijzigen). QBR-0003-ZA en de flow zelf zijn NIET
        // voorlopig. De launcher toont "(voorlopig)" naast deze stap.
        voorlopig: true,
      },
    ],
  };
}

module.exports = {
  atoomEntry,
  QBR_0003_ZA,
  QLR_0001_ZA,
};
