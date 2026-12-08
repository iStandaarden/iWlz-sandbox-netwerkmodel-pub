// ═══════════════════════════════════════════════════════════════════
// flow-s9-behandeling-nieuw.js — S9-BEHANDELING-NIEUW ·
// NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR (ITEM-0087 Fase D)
// ───────────────────────────────────────────────────────────────────
// De behandelingperiode is een nested entiteit onder leveringperiode. Er
// bestaat geen standalone ZK-template met BehandelingperiodeID als root
// (spec: QLR-0003/0006-ZK zijn de enige ZK-templates die behandelperiodes
// terugleveren, en QLR-0006-ZK vereist óók leveringperiodeID). De
// spec-conforme raadpleging voor het ZK is daarom QLR-0003-ZK (Levering
// top-down) op basis van bemiddelingspecificatieID uit subject.
//
// GEVOLG voor data-chaining: `recordID` (`Behandelingperiode/{id}`) wordt
// NIET als query-input gebruikt (AC-14). Alleen `subject` levert de
// bemiddelingspecificatieID.
//
// Spec-verankering:
//   - iwlz-specs/leveringsregister-1/graphql/notificaties/
//     NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR.md ("kan raadplegen")
//   - iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/QLR-0003-ZK.md
// ═══════════════════════════════════════════════════════════════════

'use strict';

// QLR-0003-ZK — bit-letterlijk uit
// iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/QLR-0003-ZK.md
// (regels 43-84). Alleen inline `#`-comments blijven staan.
const QLR_0003_ZK = `query Levering($bemiddelingspecificatieID: UUID!) {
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
      queryId:      'QLR-0003-ZK',
      register:     'lr',
      operatienaam: 'Levering',
      verplichteVariabelen: ['bemiddelingspecificatieID'],
      queryTemplate:        QLR_0003_ZK,
      correlatieVars:       ['bemiddelingspecificatieID'],
      // AC-14: `recordID` (`Behandelingperiode/{id}`) wordt NIET gebruikt.
      dataChaining: {
        bemiddelingspecificatieID: { bron: 'subject', stripPrefix: 'Levering/' },
      },
    },
  };
}

module.exports = {
  definitie,
  QLR_0003_ZK,
};
