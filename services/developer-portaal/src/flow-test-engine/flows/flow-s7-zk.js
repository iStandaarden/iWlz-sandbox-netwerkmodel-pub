// ═══════════════════════════════════════════════════════════════════
// flow-s7-zk.js — S7-VERZOEK-ZK · NIEUW_VERZOEK_ZORGKANTOOR (ITEM-0087 Fase B)
// ───────────────────────────────────────────────────────────────────
// S7-completering: de leverancier (ZA-bronhouder van het LR) stuurt een
// `NIEUW_VERZOEK_ZORGKANTOOR`-notificatie naar het (verantwoordelijk) ZK;
// de sandbox speelt dat ZK. Na ontvangst raadpleegt de sandbox het
// leverancier-LR met QLR-0004-ZK om te toetsen dat de leverancier het
// verzoek daadwerkelijk kan opdienen.
//
// Deze situatie leeft NAAST S7-AANMELDEN-VERZOEKAANBIEDER (flow-s7.js). PO
// heeft bewust twee losse situaties gedefinieerd i.p.v. één samengestelde
// S7 met multi-trigger raadpleging — dat zou engine-verbouwing vragen. Zie
// PO-refinement §"Situatie-indeling" en QA-refinement §5.
//
// Data-chaining (spec-verankerd, PO tabel):
//   $verzoekID                 ← recordID (strip 'Verzoek/')
//   $bemiddelingspecificatieID ← subject  (strip 'Levering/')
//
// Spec-verankering (geverifieerd 2026-07-10):
//   - iwlz-specs/leveringsregister-1/graphql/notificaties/
//     NIEUW_VERZOEK_ZORGKANTOOR.md (eventType, subjectList-vorm)
//   - iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/
//     QLR-0004-ZK.md (query Verzoek, verplichte input, veldset)
//   - iwlz-specs/generiek/schema.md — netwerkpunt.graphql v1.1
//     (IDTypeEnum: `AGB` voor afzender, `UZOVI` voor ontvanger)
// ═══════════════════════════════════════════════════════════════════

'use strict';

// QLR-0004-ZK — bit-letterlijk uit
// iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/QLR-0004-ZK.md
// (regels 42-85). Alleen de header-comments zijn weggelaten (conventie
// flow-za-01, flow-s7). Veldset, whitespace, nesting bit-identiek — de
// normalisatie-drift-guard-test in flows.test.js bewaakt dit (memory
// reference_normalisatie_drift_guard_spec_template).
const QLR_0004_ZK = `query Verzoek(
    $verzoekID: UUID!
    $bemiddelingspecificatieID: UUID!
){
    verzoek(
        where:{
            verzoekID: {eq: $verzoekID}
        }
    ){
        verzoekID
        verzoekdatum
        product
        toewijzingSoort
        leveringsvorm
        volume
        eenheid
        frequentie
        doelmatig
        toeslagreden
        verantwoord
        verzoekAanbieders{
            verzoekAanbiederID
            aanbieder
            toewijzingIngangsdatum
            toewijzingEinddatum
            toewijzingPercentage
            opname
            regiehouder
        }
        levering(
                where: {
                    bemiddelingspecificatieID: {eq: $bemiddelingspecificatieID}
                }
            )
        {
            leveringID
            bemiddelingspecificatieID
            client{
                clientID
                bsn
            }
        }
    }
}`;

// ITEM-0099 fase 2a — parametriseerbaar op casus/AGB (default = 01A / 09090001).
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S7-VERZOEK-ZK',
    beschrijving:  'Nieuw verzoek aan zorgkantoor',
    fixtureRef,
    lrAfhankelijk: true,
    virtueleZaAgb,
    volgorde:      'strikt',
    tijdvensterMs: 15000,
    intern:        false,
    spoor:         'bronhouder',
    triggers: [
      {
        trigger:        'NIEUW_VERZOEK_ZORGKANTOOR',
        recordIdPrefix: 'Verzoek',
        verwachteRaadplegingen: [],
      },
    ],
    bronhouderRaadpleging: {
      queryId:      'QLR-0004-ZK',
      register:     'lr',
      operatienaam: 'Verzoek',
      verplichteVariabelen: ['verzoekID', 'bemiddelingspecificatieID'],
      queryTemplate:        QLR_0004_ZK,
      // Correlatie op de where{}-filter-variabele. QLR-0004-ZK filtert alleen
      // op $verzoekID (bemiddelingspecificatieID wordt gebruikt op de nested
      // `levering(where:...)`-node, niet op de top-level query — spec regels
      // 47-49 vs. 71-75 van QLR-0004-ZK.md).
      correlatieVars: ['verzoekID'],
      // Data-chaining: per verplichte-variabele hoe de sandbox hem
      // uit de notificatie afleidt.
      dataChaining: {
        verzoekID:                 { bron: 'recordID', stripPrefix: 'Verzoek/' },
        bemiddelingspecificatieID: { bron: 'subject',  stripPrefix: 'Levering/' },
      },
    },
  };
}

module.exports = {
  definitie,
  QLR_0004_ZK,
};
