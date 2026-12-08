// ═══════════════════════════════════════════════════════════════════
// flow-s8-start.js — S8-LEVERING-START · NIEUWE_LEVERINGPERIODE_ZORGKANTOOR
// (ITEM-0087 Fase C)
// ───────────────────────────────────────────────────────────────────
// De leverancier (ZA-bronhouder van LR) meldt aan het verantwoordelijke ZK
// dat er een NIEUWE leveringperiode is (levering start). Sandbox raadpleegt
// het leverancier-LR met QLR-0006-ZK om te toetsen dat de leveringperiode
// spec-conform beschikbaar is.
//
// Data-chaining (spec-verankerd):
//   $leveringperiodeID          ← recordID (strip 'Leveringperiode/')
//   $bemiddelingspecificatieID  ← subject  (strip 'Levering/')
//
// Spec-verankering:
//   - iwlz-specs/leveringsregister-1/graphql/notificaties/
//     NIEUWE_LEVERINGPERIODE_ZORGKANTOOR.md ("kan raadplegen")
//   - iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/QLR-0006-ZK.md
// ═══════════════════════════════════════════════════════════════════

'use strict';

// QLR-0006-ZK — bit-letterlijk uit
// iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/QLR-0006-ZK.md
// (regels 44-103, alleen inline `#`-comments blijven staan; normalisatie-
// vergelijkingstest bewaakt drift). De spec-annotatie "Verzoek mag hier
// (nog) niet worden opgevraagd omdat deze query ook voor een uitvoerend
// zorgkantoor van toepassing is" is BEWUST behouden — annotatie hoort bij
// het contract.
const QLR_0006_ZK = `query Leveringperiode(
  $leveringperiodeID: UUID!
  $bemiddelingspecificatieID: UUID!
) {
  leveringperiode(where: { leveringperiodeID: { eq: $leveringperiodeID } }) {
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
    id:            'S8-LEVERING-START',
    beschrijving:  'Nieuwe leveringperiode (start levering)',
    fixtureRef,
    lrAfhankelijk: true,
    virtueleZaAgb,
    volgorde:      'strikt',
    tijdvensterMs: 15000,
    intern:        false,
    spoor:         'bronhouder',
    triggers: [
      {
        trigger:        'NIEUWE_LEVERINGPERIODE_ZORGKANTOOR',
        recordIdPrefix: 'Leveringperiode',
        verwachteRaadplegingen: [],
      },
    ],
    bronhouderRaadpleging: {
      queryId:      'QLR-0006-ZK',
      register:     'lr',
      operatienaam: 'Leveringperiode',
      verplichteVariabelen: ['leveringperiodeID', 'bemiddelingspecificatieID'],
      queryTemplate:        QLR_0006_ZK,
      correlatieVars:       ['leveringperiodeID'],  // where{}-filter op top-level query
      dataChaining: {
        leveringperiodeID:         { bron: 'recordID', stripPrefix: 'Leveringperiode/' },
        bemiddelingspecificatieID: { bron: 'subject',  stripPrefix: 'Levering/' },
      },
    },
  };
}

module.exports = {
  definitie,
  QLR_0006_ZK,
};
