// ═══════════════════════════════════════════════════════════════════
// flow-za-05.js — Atoom A-REGIEH-GEWIJZIGD (ITEM-0083 AC A-1)
// ───────────────────────────────────────────────────────────────────
// Gewijzigde Regiehouder → zorgaanbieder raadpleegt QBR-0009-ZAr.
//
// Zusteratoom van A-REGIEH-NIEUW (flow-za-04). Enige spec-verschil:
// de trigger-constante is `GEWIJZIGDE_REGIEHOUDER_ZORGAANBIEDER` i.p.v.
// `NIEUWE_...`. De vervolgraadpleging (QBR-0009-ZAr) is architectureel
// identiek: zelfde operatienaam, zelfde verplichte variabelen, zelfde
// query-template. We hergebruiken daarom de template en velden uit
// flow-za-04 om spec-drift tussen de twee atomen te voorkomen.
//
// Spec-conformantie (geverifieerd 2026-07-09):
//   - iwlz-specs/bemiddelingsregister-1/graphql/notificaties/
//     GEWIJZIGDE_REGIEHOUDER_ZORGAANBIEDER.md — bevat expliciete
//     "kan raadplegen"-zin: vervolgraadpleging is verwacht.
//   - recordID-vorm: `Regiehouder/{regiehouderID}` (idem A-REGIEH-NIEUW).
//   - QBR-0009-ZAr.md — operatienaam `Regiehouder`, $regiehouderID +
//     $instelling (= eigen AGB).
//
// Registratie als zelfstandige FLOW-ZA-05 is optioneel; buiten scope van
// ITEM-0083. Het atoom leeft primair als trigger-entry in flow-s2.js.
// ═══════════════════════════════════════════════════════════════════

'use strict';

const flowZa04 = require('./flow-za-04');

function atoomEntry() {
  return {
    trigger:        'GEWIJZIGDE_REGIEHOUDER_ZORGAANBIEDER',
    recordIdPrefix: 'Regiehouder',
    verwachteRaadplegingen: [
      {
        queryId:              'QBR-0009-ZAr',
        register:             'br',
        operatienaam:         'Regiehouder',
        verplichteVariabelen: ['regiehouderID', 'instelling'],
        queryTemplate:        flowZa04.QBR_0009_ZAr,
        // Opvang-correlatie: leverancier stuurt $regiehouderID; opvang-runner
        // strip de `Regiehouder/`-prefix uit trigger-recordID.
        correlatieVar: 'regiehouderID',
      },
    ],
  };
}

module.exports = {
  atoomEntry,
};
