// ═══════════════════════════════════════════════════════════════════
// flow-s9-afstel-nieuw.js — S9-AFSTEL-NIEUW · NIEUW_AFSTEL_ZORGKANTOOR
// (ITEM-0087 Fase D)
// ───────────────────────────────────────────────────────────────────
// Spec-verankering:
//   - iwlz-specs/leveringsregister-1/graphql/notificaties/
//     NIEUW_AFSTEL_ZORGKANTOOR.md ("kan raadplegen")
//   - iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/QLR-0008-ZK.md
// ═══════════════════════════════════════════════════════════════════

'use strict';

// QLR-0008-ZK — bit-letterlijk uit
// iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/QLR-0008-ZK.md
// (regels 44-87). Alleen inline `#`-comments blijven staan. Twee spec-
// annotaties BEHOUDEN: "afstel hoeft niet extra opgevraagd te worden..."
// en "Verzoek mag hier (nog) niet worden opgevraagd...".
const QLR_0008_ZK = `query Afstel($afstelID: UUID!, $bemiddelingspecificatieID: UUID!) {
  afstel(where: { afstelID: { eq: $afstelID } }) {
    afstelID
    afsteldatum
    vaststellingMoment
    reden
    aanbiederBestemming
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
      # afstel hoeft niet extra opgevraagd te worden omdat we vanuit afstel al in de context zitten en er maar 1 afstel per levering kan zijn
      # Verzoek mag hier (nog) niet worden opgevraagd omdat deze query ook voor een uitvoerend zorgkantoor van toepassing is
    }
  }
}`;

// ITEM-0099 fase 2a — parametriseerbaar op casus/AGB (default = 01A / 09090001).
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S9-AFSTEL-NIEUW',
    beschrijving:  'Nieuw afstel',
    fixtureRef,
    lrAfhankelijk: true,
    virtueleZaAgb,
    volgorde:      'strikt',
    tijdvensterMs: 15000,
    intern:        false,
    spoor:         'bronhouder',
    triggers: [
      {
        trigger:        'NIEUW_AFSTEL_ZORGKANTOOR',
        recordIdPrefix: 'Afstel',
        verwachteRaadplegingen: [],
      },
    ],
    bronhouderRaadpleging: {
      queryId:      'QLR-0008-ZK',
      register:     'lr',
      operatienaam: 'Afstel',
      verplichteVariabelen: ['afstelID', 'bemiddelingspecificatieID'],
      queryTemplate:        QLR_0008_ZK,
      correlatieVars:       ['afstelID'],
      dataChaining: {
        afstelID:                  { bron: 'recordID', stripPrefix: 'Afstel/' },
        bemiddelingspecificatieID: { bron: 'subject',  stripPrefix: 'Levering/' },
      },
    },
  };
}

module.exports = {
  definitie,
  QLR_0008_ZK,
};
