// ═══════════════════════════════════════════════════════════════════
// flow-s9-uitstel-gewijzigd.js — S9-UITSTEL-GEWIJZIGD
// GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR (ITEM-0087 Fase D)
// ───────────────────────────────────────────────────────────────────
// Hergebruikt QLR-0007-ZK-template letterlijk (drift-guard).
// ═══════════════════════════════════════════════════════════════════

'use strict';

const nieuw = require('./flow-s9-uitstel-nieuw');

// ITEM-0099 fase 2a — parametriseerbaar op casus/AGB (default = 01A / 09090001).
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S9-UITSTEL-GEWIJZIGD',
    beschrijving:  'Gewijzigde uitstelperiode',
    fixtureRef,
    lrAfhankelijk: true,
    virtueleZaAgb,
    volgorde:      'strikt',
    tijdvensterMs: 15000,
    intern:        false,
    spoor:         'bronhouder',
    triggers: [
      {
        trigger:        'GEWIJZIGDE_UITSTELPERIODE_ZORGKANTOOR',
        recordIdPrefix: 'Uitstelperiode',
        verwachteRaadplegingen: [],
      },
    ],
    bronhouderRaadpleging: {
      queryId:      'QLR-0007-ZK',
      register:     'lr',
      operatienaam: 'Uitstelperiode',
      verplichteVariabelen: ['uitstelperiodeID', 'bemiddelingspecificatieID'],
      queryTemplate:        nieuw.QLR_0007_ZK,
      correlatieVars:       ['uitstelperiodeID'],
      dataChaining: {
        uitstelperiodeID:          { bron: 'recordID', stripPrefix: 'Uitstelperiode/' },
        bemiddelingspecificatieID: { bron: 'subject',  stripPrefix: 'Levering/' },
      },
    },
  };
}

module.exports = { definitie };
