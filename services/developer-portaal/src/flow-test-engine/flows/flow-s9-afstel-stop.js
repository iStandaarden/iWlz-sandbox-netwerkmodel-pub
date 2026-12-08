// ═══════════════════════════════════════════════════════════════════
// flow-s9-afstel-stop.js — S9-AFSTEL-STOP ·
// VERWIJDERD_AFSTEL_ZORGKANTOOR (ITEM-0087 Fase E)
// ───────────────────────────────────────────────────────────────────
// INFORMEREND (holle pass): spec-zin
//   "op de hoogte is van de verwijdering van een afstel"
// (bron: iwlz-specs/leveringsregister-1/graphql/notificaties/
//        VERWIJDERD_AFSTEL_ZORGKANTOOR.md)
//
// SCHULD-annotatie (architectuurdoc §5.5, ITEM-0083 patroon):
//   Negatieve tijdvenster-check niet geïmplementeerd. Volgticket.
// ═══════════════════════════════════════════════════════════════════

'use strict';

// ITEM-0099 fase 2a — parametriseerbaar op casus/AGB (default = 01A / 09090001).
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S9-AFSTEL-STOP',
    beschrijving:  'Verwijderd afstel',
    fixtureRef,
    lrAfhankelijk: true,
    virtueleZaAgb,
    volgorde:      'strikt',
    tijdvensterMs: 15000,
    intern:        false,
    spoor:         'bronhouder',
    informerend:   true,
    triggers: [
      {
        trigger:        'VERWIJDERD_AFSTEL_ZORGKANTOOR',
        recordIdPrefix: 'Afstel',
        verwachteRaadplegingen: [],
      },
    ],
  };
}

module.exports = { definitie };
