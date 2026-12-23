// ═══════════════════════════════════════════════════════════════════
// flow-s9-behandeling-gewijzigd.js — S9-BEHANDELING-GEWIJZIGD
// GEWIJZIGDE_BEHANDELINGPERIODE_ZORGKANTOOR (ITEM-0087 Fase D)
// ───────────────────────────────────────────────────────────────────
// Zelfde contract als S9-BEHANDELING-NIEUW, andere trigger. Hergebruikt
// QLR-0010-ZK-template letterlijk (drift-guard).
// ═══════════════════════════════════════════════════════════════════

'use strict';

const nieuw = require('./flow-s9-behandeling-nieuw');

// ITEM-0099 fase 2a — parametriseerbaar op casus/AGB (default = 01A / 09090001).
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S9-BEHANDELING-GEWIJZIGD',
    beschrijving:  'Gewijzigde behandelingperiode',
    fixtureRef,
    lrAfhankelijk: true,
    virtueleZaAgb,
    volgorde:      'strikt',
    tijdvensterMs: 15000,
    intern:        false,
    spoor:         'bronhouder',
    triggers: [
      {
        trigger:        'GEWIJZIGDE_BEHANDELINGPERIODE_ZORGKANTOOR',
        recordIdPrefix: 'Behandelingperiode',
        verwachteRaadplegingen: [],
      },
    ],
    bronhouderRaadpleging: {
      queryId:      'QLR-0010-ZK',
      register:     'lr',
      operatienaam: 'Behandelingperiode',
      verplichteVariabelen: ['behandelingperiodeID', 'bemiddelingspecificatieID'],
      queryTemplate:        nieuw.QLR_0010_ZK,
      correlatieVars:       ['behandelingperiodeID'],
      dataChaining: {
        behandelingperiodeID:      { bron: 'recordID', stripPrefix: 'Behandelingperiode/' },
        bemiddelingspecificatieID: { bron: 'subject',  stripPrefix: 'Levering/' },
      },
    },
  };
}

module.exports = { definitie };
