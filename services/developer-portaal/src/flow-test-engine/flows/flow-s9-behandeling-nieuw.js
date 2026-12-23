// ═══════════════════════════════════════════════════════════════════
// flow-s9-behandeling-nieuw.js — S9-BEHANDELING-NIEUW ·
// NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR (ITEM-0087 Fase D)
// ───────────────────────────────────────────────────────────────────
// Het zorgkantoor raadpleegt de behandelingperiode met QLR-0010-ZK
// (UCLR-0010): behandelingperiodeID uit recordID, bemiddelingspecificatieID
// uit subject.
//
// Spec-verankering:
//   - iwlz-specs/leveringsregister-1/graphql/notificaties/
//     NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR.md ("kan raadplegen")
//   - iwlz-specs/leveringsregister-1/raadplegen/use-cases/UCLR-0010.md
//   - iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/QLR-0010-ZK.md
// ═══════════════════════════════════════════════════════════════════

'use strict';

// QLR-0010-ZK — bit-letterlijk uit
// iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/QLR-0010-ZK.md
// (regels 44-110). Alleen inline `#`-comments blijven staan. Spec-annotatie
// "Verzoek mag hier (nog) niet worden opgevraagd" behouden.
const QLR_0010_ZK = `query Behandelingperiode(
  $behandelingperiodeID: UUID!
  $bemiddelingspecificatieID: UUID!
) {
  behandelingperiode(
    where: { behandelingperiodeID: { eq: $behandelingperiodeID } }
  ) {
    behandelingperiodeID
    ingangsdatum
    einddatum
    leveringperiode {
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
        client {
          clientID
          bsn
        }
        bemiddelingspecificatieID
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
  }
}`;

// ITEM-0099 fase 2a — parametriseerbaar op casus/AGB (default = 01A / 09090001).
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S9-BEHANDELING-NIEUW',
    beschrijving:  'Nieuwe behandelingperiode',
    fixtureRef,
    lrAfhankelijk: true,
    virtueleZaAgb,
    volgorde:      'strikt',
    tijdvensterMs: 15000,
    intern:        false,
    spoor:         'bronhouder',
    triggers: [
      {
        trigger:        'NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR',
        recordIdPrefix: 'Behandelingperiode',
        verwachteRaadplegingen: [],
      },
    ],
    bronhouderRaadpleging: {
      queryId:      'QLR-0010-ZK',
      register:     'lr',
      operatienaam: 'Behandelingperiode',
      verplichteVariabelen: ['behandelingperiodeID', 'bemiddelingspecificatieID'],
      queryTemplate:        QLR_0010_ZK,
      correlatieVars:       ['behandelingperiodeID'],
      dataChaining: {
        behandelingperiodeID:      { bron: 'recordID', stripPrefix: 'Behandelingperiode/' },
        bemiddelingspecificatieID: { bron: 'subject',  stripPrefix: 'Levering/' },
      },
    },
  };
}

module.exports = {
  definitie,
  QLR_0010_ZK,
};
