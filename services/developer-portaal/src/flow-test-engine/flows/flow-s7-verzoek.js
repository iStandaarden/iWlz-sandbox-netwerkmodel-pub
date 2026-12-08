// ═══════════════════════════════════════════════════════════════════
// flow-s7-verzoek.js — S7-VERZOEK · geünificeerd Verzoek + VerzoekAanbieder
// (ITEM-0156, spec-conform per LRB0046/0047 + LRI0005)
// ───────────────────────────────────────────────────────────────────
// Een Verzoek is ÉÉN processtap: de registrerende partij vult eerst de
// Verzoek-entiteit in en daarna één of meer VerzoekAanbieder-entiteiten,
// in één handeling. Vervolgens verstuurt de software:
//   1. ALTIJD  `NIEUW_VERZOEK_ZORGKANTOOR`               → verantwoordelijk ZK
//   2. Per VerzoekAanbieder met een andere aanbieder:
//              `NIEUW_VERZOEKAANBIEDER_AANBIEDER`        → die andere aanbieder
//
// Deze flow modelleert die processtap als één situatie met multi-trigger
// (`triggers[]` met 1 of 2 entries afhankelijk van `andereAanbiederInSandbox`).
// Elke trigger-entry draagt ZIJN EIGEN `bronhouderRaadpleging` (per-trigger
// contract, ITEM-0156 AC-4): QLR-0004-ZK voor de ZK-notificatie,
// QLR-0002-ZA voor de VerzoekAanbieder-notificatie. Er is GEEN top-level
// `bronhouderRaadpleging`-veld op deze flow.
//
// Bestemmingsafhankelijke toetsing:
//   - `andereAanbiederInSandbox=true`  → beide triggers actief; sandbox
//     verwacht beide notificaties en raadpleegt bij beide terug.
//   - `andereAanbiederInSandbox=false` → alleen de ZK-trigger; de
//     `NIEUW_VERZOEKAANBIEDER_AANBIEDER` gaat naar de leverancier zelf
//     (die speelt de andere aanbieder extern) en komt niet bij de sandbox
//     aan. Geen rood, geen "gemist" — de tweede trigger bestaat gewoon
//     niet aan sandbox-kant.
//
// Data-chaining (per trigger, spec-verankerd):
//   QLR-0004-ZK:
//     $verzoekID                 ← recordID (strip 'Verzoek/')
//     $bemiddelingspecificatieID ← subject  (strip 'Levering/')
//   QLR-0002-ZA:
//     $verzoekAanbiederID ← recordID (strip 'VerzoekAanbieder/')
//     $aanbieder          ← ontvangerID (AGB van de raadplegende aanbieder)
//
// Spec-verankering (geverifieerd 2026-07-17):
//   - iwlz-specs/leveringsregister-1/regels/bedrijfsregel/LRB0046.md
//     "één indiening"
//   - iwlz-specs/leveringsregister-1/regels/bedrijfsregel/LRB0047.md
//     "één vastlegging"
//   - iwlz-specs/leveringsregister-1/regels/invulinstructie/LRI0005.md
//     "één Verzoek voor de aanbieders A, B en C"
//   - iwlz-specs/leveringsregister-1/graphql/notificaties/
//     NIEUW_VERZOEK_ZORGKANTOOR.md         (VERPLICHT, altijd)
//   - iwlz-specs/leveringsregister-1/graphql/notificaties/
//     NIEUW_VERZOEKAANBIEDER_AANBIEDER.md  (VERPLICHT, per VA-andere-aanbieder)
//   - iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/QLR-0004-ZK.md
//   - iwlz-specs/leveringsregister-1/graphql/queries/aanbieder/QLR-0002-ZA.md
//   - iwlz-specs/generiek/schema.md (IDTypeEnum)
// ═══════════════════════════════════════════════════════════════════

'use strict';

// QLR-0004-ZK — bit-letterlijk uit
// iwlz-specs/leveringsregister-1/graphql/queries/zorgkantoor/QLR-0004-ZK.md
// (regels 42-85). Alleen header-comments zijn weggelaten (conventie
// flow-za-01, flow-s7). De normalisatie-drift-guard-test in flows.test.js
// bewaakt bit-identiek zijn met de spec-MD.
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

// QLR-0002-ZA — bit-letterlijk uit
// iwlz-specs/leveringsregister-1/graphql/queries/aanbieder/QLR-0002-ZA.md
// (regels 43-91). De normalisatie-drift-guard-test in flows.test.js
// bewaakt bit-identiek zijn met de spec-MD.
const QLR_0002_ZA = `query VerzoekAanbieder(
    $verzoekAanbiederID: UUID!
    $aanbieder: String!
){
    verzoekAanbieder(
        where:{
            verzoekAanbiederID: {eq: $verzoekAanbiederID}
            aanbieder: {eq: $aanbieder}
        }
    ){
        verzoekAanbiederID
        aanbieder
        toewijzingIngangsdatum
        toewijzingEinddatum
        toewijzingPercentage
        opname
        regiehouder
        verzoek{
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
            levering{
                leveringID
                client{
                    clientID
                    bsn
                }
            }
        }
    }
}`;

// Per-trigger bronhouder-raadpleging voor de ZK-notificatie.
// De runner (bronhouder-runner.js) leest deze structuur letterlijk zodra
// hij een `triggers[]`-flow met per-entry `bronhouderRaadpleging` ziet.
function _brZk() {
  return {
    queryId:      'QLR-0004-ZK',
    register:     'lr',
    operatienaam: 'Verzoek',
    verplichteVariabelen: ['verzoekID', 'bemiddelingspecificatieID'],
    queryTemplate:        QLR_0004_ZK,
    // Correlatie op de where{}-filter-variabele (top-level `verzoek(where:...)`).
    // `bemiddelingspecificatieID` filtert op de nested `levering(where:...)`-
    // node (spec regels 71-75), niet op de root — dus niet in correlatieVars.
    correlatieVars: ['verzoekID'],
    dataChaining: {
      verzoekID:                 { bron: 'recordID', stripPrefix: 'Verzoek/' },
      bemiddelingspecificatieID: { bron: 'subject',  stripPrefix: 'Levering/' },
    },
  };
}

// Per-trigger bronhouder-raadpleging voor de VerzoekAanbieder-notificatie
// (naar de andere aanbieder). Correlatie op beide sleutels want de spec-
// query filtert op `verzoekAanbiederID` + `aanbieder`.
function _brAanbieder() {
  return {
    queryId:      'QLR-0002-ZA',
    register:     'lr',
    operatienaam: 'VerzoekAanbieder',
    verplichteVariabelen: ['verzoekAanbiederID', 'aanbieder'],
    queryTemplate:        QLR_0002_ZA,
    correlatieVars: ['verzoekAanbiederID', 'aanbieder'],
    correlatieVar:  'verzoekAanbiederID',   // backward-compat fallback
    dataChaining: {
      verzoekAanbiederID: { bron: 'recordID',    stripPrefix: 'VerzoekAanbieder/' },
      aanbieder:          { bron: 'ontvangerID' },
    },
  };
}

// ITEM-0156 — parametriseerbaar op casus/AGB/andere-aanbieder-modus.
// Default = 01A / 09090001 (Dennenrust) analoog aan alle andere S-flows;
// de reis-runner override't per reis via anker.fixtureRef + virtueleZaAgb.
// Type B (multi-aanbieder De Molen + Zeezorg) gebruikt casus 02 via het
// reis-anker; de referentie-producer koppelt via CASUS_PER_FLOW['S7-VERZOEK']='02'.
function definitie(params = {}) {
  const {
    fixtureRef = '01A',
    virtueleZaAgb = '09090001',
    andereAanbiederInSandbox = true,
  } = params;

  const triggers = [
    {
      trigger:        'NIEUW_VERZOEK_ZORGKANTOOR',
      recordIdPrefix: 'Verzoek',
      verwachteRaadplegingen: [],
      bronhouderRaadpleging: _brZk(),
    },
  ];
  if (andereAanbiederInSandbox === true) {
    triggers.push({
      trigger:        'NIEUW_VERZOEKAANBIEDER_AANBIEDER',
      recordIdPrefix: 'VerzoekAanbieder',
      verwachteRaadplegingen: [],
      bronhouderRaadpleging: _brAanbieder(),
    });
  }

  return {
    id:            'S7-VERZOEK',
    beschrijving:  'Verzoek registreren (Verzoek + VerzoekAanbieder(s))',
    fixtureRef,
    lrAfhankelijk: true,
    virtueleZaAgb,
    volgorde:      'strikt',
    tijdvensterMs: 15000,
    intern:        false,
    spoor:         'bronhouder',
    triggers,
    // BEWUST GEEN top-level `bronhouderRaadpleging` (per-trigger contract).
    // De registry gooit een validatiefout wanneer je toch een top-level
    // veld zet terwijl `triggers.length > 1` — dat contract wordt hier
    // afgedwongen (ITEM-0156 AC-4b + C1).
  };
}

module.exports = {
  definitie,
  QLR_0004_ZK,
  QLR_0002_ZA,
};
