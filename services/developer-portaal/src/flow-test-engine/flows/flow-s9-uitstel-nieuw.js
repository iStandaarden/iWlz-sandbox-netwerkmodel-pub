// ═══════════════════════════════════════════════════════════════════
// flow-s9-uitstel-nieuw.js — S9-UITSTEL-NIEUW ·
// NIEUWE_UITSTELPERIODE_ZORGKANTOOR (ITEM-0087 Fase D)
// ───────────────────────────────────────────────────────────────────
// Spec-verankering:
//   - iwlz-specs/leveringsregister-1/graphql/notificaties/
//     NIEUWE_UITSTELPERIODE_ZORGKANTOOR.md ("kan raadplegen")
//   - iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/QLR-0007-ZK.md
// ═══════════════════════════════════════════════════════════════════

'use strict';

// QLR-0007-ZK — bit-letterlijk uit
// iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/QLR-0007-ZK.md
// (regels 44-98). Alleen inline `#`-comments blijven staan. Spec-annotatie
// "Verzoek mag hier (nog) niet worden opgevraagd" behouden.
const QLR_0007_ZK = `query Uitstelperiode(
  $uitstelperiodeID: UUID!
  $bemiddelingspecificatieID: UUID!
) {
  uitstelperiode(where: { uitstelperiodeID: { eq: $uitstelperiodeID } }) {
    uitstelperiodeID
    ingangsdatum
    vaststellingMoment
    reden
    leveringsstatus
    leveringsstatusClassificatie
    einddatum
    levering(
      where: { bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID } }
    ) {
      leveringID
      bemiddelingspecificatieID
      client {
        clientID
        bsn
      }
      leveringperiodes {
        leveringperiodeID
        ingangsdatum
        vaststellingMoment
        sleuteldatum
        einddatum
        beeindigingReden
        aanbiederBestemming
        behandelingperiodes {
          behandelingperiodeID
          ingangsdatum
          einddatum
        }
      }
      uitstelperiodes {
        uitstelperiodeID
        ingangsdatum
        vaststellingMoment
        reden
        leveringsstatus
        leveringsstatusClassificatie
        einddatum
      }
      afstel {
        afstelID
        afsteldatum
        vaststellingMoment
        reden
        aanbiederBestemming
      }
      # Verzoek mag hier (nog) niet worden opgevraagd omdat deze query ook voor een uitvoerend zorgkantoor van toepassing is
    }
  }
}`;

// ITEM-0099 fase 2a — parametriseerbaar op casus/AGB (default = 01A / 09090001).
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S9-UITSTEL-NIEUW',
    beschrijving:  'Nieuwe uitstelperiode',
    fixtureRef,
    lrAfhankelijk: true,
    virtueleZaAgb,
    volgorde:      'strikt',
    tijdvensterMs: 15000,
    intern:        false,
    spoor:         'bronhouder',
    triggers: [
      {
        trigger:        'NIEUWE_UITSTELPERIODE_ZORGKANTOOR',
        recordIdPrefix: 'Uitstelperiode',
        verwachteRaadplegingen: [],
      },
    ],
    bronhouderRaadpleging: {
      queryId:      'QLR-0007-ZK',
      register:     'lr',
      operatienaam: 'Uitstelperiode',
      verplichteVariabelen: ['uitstelperiodeID', 'bemiddelingspecificatieID'],
      queryTemplate:        QLR_0007_ZK,
      correlatieVars:       ['uitstelperiodeID'],
      dataChaining: {
        uitstelperiodeID:          { bron: 'recordID', stripPrefix: 'Uitstelperiode/' },
        bemiddelingspecificatieID: { bron: 'subject',  stripPrefix: 'Levering/' },
      },
    },
  };
}

module.exports = {
  definitie,
  QLR_0007_ZK,
};
