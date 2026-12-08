// ═══════════════════════════════════════════════════════════════════
// flow-s9-levering-gewijzigd.js — S9-LEVERING-GEWIJZIGD
// GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR (ITEM-0087 Fase D)
// ───────────────────────────────────────────────────────────────────
// Zelfde contract als S8-LEVERING-START, andere trigger. Hergebruikt de
// QLR-0006-ZK-template letterlijk (spec-drift-guard: één plek).
// ═══════════════════════════════════════════════════════════════════

'use strict';

const s8Start = require('./flow-s8-start');

// ITEM-0099 fase 2a — parametriseerbaar op casus/AGB (default = 01A / 09090001).
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S9-LEVERING-GEWIJZIGD',
    beschrijving:  'Gewijzigde leveringperiode',
    fixtureRef,
    lrAfhankelijk: true,
    virtueleZaAgb,
    volgorde:      'strikt',
    tijdvensterMs: 15000,
    intern:        false,
    spoor:         'bronhouder',
    triggers: [
      {
        trigger:        'GEWIJZIGDE_LEVERINGPERIODE_ZORGKANTOOR',
        recordIdPrefix: 'Leveringperiode',
        verwachteRaadplegingen: [],
      },
    ],
    bronhouderRaadpleging: {
      queryId:      'QLR-0006-ZK',
      register:     'lr',
      operatienaam: 'Leveringperiode',
      verplichteVariabelen: ['leveringperiodeID', 'bemiddelingspecificatieID'],
      queryTemplate:        s8Start.QLR_0006_ZK,
      correlatieVars:       ['leveringperiodeID'],
      dataChaining: {
        leveringperiodeID:         { bron: 'recordID', stripPrefix: 'Leveringperiode/' },
        bemiddelingspecificatieID: { bron: 'subject',  stripPrefix: 'Levering/' },
      },
    },
  };
}

module.exports = { definitie };
