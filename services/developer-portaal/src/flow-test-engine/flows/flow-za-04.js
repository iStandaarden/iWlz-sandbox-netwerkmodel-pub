// ═══════════════════════════════════════════════════════════════════
// flow-za-04.js — Atoom A-REGIEH-NIEUW (ITEM-0082)
// ───────────────────────────────────────────────────────────────────
// Nieuwe Regiehouder → zorgaanbieder raadpleegt QBR-0009-ZAr.
//
// Dit atoom is de bouwsteen die S1 "Nieuwe toewijzing" combineert met
// A-BEMSPEC-NIEUW (uit flow-za-01) via `triggers[]`. Het atoom staat als
// zelfstandig object ter beschikking zodat toekomstige Laag-2-situaties
// (S2..S9) hem kunnen hergebruiken zonder duplicatie.
//
// Spec-conformantie (geverifieerd 2026-07-09):
//   - iwlz-specs/bemiddelingsregister-1/graphql/notificaties/
//     NIEUWE_REGIEHOUDER_ZORGAANBIEDER.md — eventType, subject/recordID-vorm
//   - iwlz-specs/bemiddelingsregister-1/graphql/queries/zorgaanbieder/
//     QBR-0009-ZAr.md — operatienaam `Regiehouder`, verplichte input
//     $regiehouderID: UUID! + $instelling: String! (= eigen AGB).
//   - iwlz-specs/bemiddelingsregister-1/raadplegen/use-cases/UCBR-0009.md —
//     query-template-tabel leidend (niet het mermaid-diagram: dat noemt
//     foutief QBR-0001-ZKi + NIEUWE_REGIEROL_ZORGAANBIEDER).
//
// Registratie als zelfstandige FLOW-ZA-04 is optioneel; buiten scope van
// ITEM-0082 (zie sectie "Buiten scope" van het ticket). Het atoom leeft
// primair als trigger-entry in flow-s1.js.
// ═══════════════════════════════════════════════════════════════════

'use strict';

// Template LETTERLIJK uit iwlz-specs/bemiddelingsregister-1/graphql/queries/
// zorgaanbieder/QBR-0009-ZAr.md — comments verwijderd.
const QBR_0009_ZAr = `query Regiehouder(
  $regiehouderID: UUID!
  $instelling: String!
) {
  regiehouder(
    where: {
      regiehouderID: { eq: $regiehouderID }
      instelling: { eq: $instelling }
    }
  ) {
    regiehouderID
    instelling
    ingangsdatum
    einddatum
    regierol
    bemiddeling {
      bemiddelingID
      wlzIndicatieID
      verantwoordelijkZorgkantoor
      verantwoordelijkheidIngangsdatum
      verantwoordelijkheidEinddatum
      client {
        bsn
        clientID
        taal
        communicatievorm
        huisarts
        leefeenheid
      }
    }
  }
}`;

// Het atoom als trigger-entry-object — direct importeerbaar door een
// Laag-2-flow (bv. flow-s1.js). Elke Laag-2-flow bundelt één of meer van
// deze entries via `triggers[]`.
function atoomEntry() {
  return {
    trigger:        'NIEUWE_REGIEHOUDER_ZORGAANBIEDER',
    recordIdPrefix: 'Regiehouder',
    verwachteRaadplegingen: [
      {
        queryId:              'QBR-0009-ZAr',
        register:             'br',
        operatienaam:         'Regiehouder',
        verplichteVariabelen: ['regiehouderID', 'instelling'],
        queryTemplate:        QBR_0009_ZAr,
        // Opvang-correlatie: leverancier stuurt $regiehouderID; opvang-runner
        // strip de `Regiehouder/`-prefix uit trigger-recordID.
        correlatieVar: 'regiehouderID',
      },
    ],
  };
}

module.exports = {
  atoomEntry,
  QBR_0009_ZAr,
};
