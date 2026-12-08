// ═══════════════════════════════════════════════════════════════════
// flow-s9-afstel-gewijzigd.js — S9-AFSTEL-GEWIJZIGD ·
// GEWIJZIGD_AFSTEL_ZORGKANTOOR (ITEM-0087 Fase D)
// ───────────────────────────────────────────────────────────────────
// Hergebruikt QLR-0008-ZK-template letterlijk (drift-guard).
// ═══════════════════════════════════════════════════════════════════

'use strict';

const nieuw = require('./flow-s9-afstel-nieuw');

// ITEM-0099 fase 2a — parametriseerbaar op casus/AGB (default = 01A / 09090001).
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S9-AFSTEL-GEWIJZIGD',
    beschrijving:  'Gewijzigd afstel',
    fixtureRef,
    lrAfhankelijk: true,
    virtueleZaAgb,
    volgorde:      'strikt',
    tijdvensterMs: 15000,
    intern:        false,
    spoor:         'bronhouder',
    triggers: [
      {
        trigger:        'GEWIJZIGD_AFSTEL_ZORGKANTOOR',
        recordIdPrefix: 'Afstel',
        verwachteRaadplegingen: [],
      },
    ],
    bronhouderRaadpleging: {
      queryId:      'QLR-0008-ZK',
      register:     'lr',
      operatienaam: 'Afstel',
      verplichteVariabelen: ['afstelID', 'bemiddelingspecificatieID'],
      queryTemplate:        nieuw.QLR_0008_ZK,
      correlatieVars:       ['afstelID'],
      dataChaining: {
        afstelID:                  { bron: 'recordID', stripPrefix: 'Afstel/' },
        bemiddelingspecificatieID: { bron: 'subject',  stripPrefix: 'Levering/' },
      },
    },
  };
}

module.exports = { definitie };
