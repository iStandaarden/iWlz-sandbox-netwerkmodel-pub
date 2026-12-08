// ═══════════════════════════════════════════════════════════════════
// flow-s7.js — S7 · Aanmelden als aanbieder (bronhouder-spoor, ITEM-0086)
// ───────────────────────────────────────────────────────────────────
// Eerste bronhouder-situatie (spoor='bronhouder') in de flow-test-engine.
// Richting B: de leverancier is LR-bronhouder, de sandbox is ontvanger.
//
// Driedelige toets (architectuurdoc §3 richting B):
//   1. De leverancier VERZENDT `NIEUW_VERZOEKAANBIEDER_AANBIEDER` naar de
//      sandbox-ontvanger (`POST /api/bronhouder/ontvang-notificatie`).
//   2. De sandbox RAADPLEEGT vervolgens de leverancier-LR met QLR-0002-ZA
//      op basis van data-chaining uit de notificatie.
//   3. De LEVERANCIER-LR RESPONSE wordt getoetst (spec-veldset, verwacht
//      record, correlatie op verzoekAanbiederID + aanbieder).
//
// LR-schakelaar op SITUATIE-niveau (architectuurdoc §5.3):
//   `lrAfhankelijk: true` op de situatie zelf → hele situatie verborgen
//   in de keuzelijsten bij LR-uit. Dit onderscheidt zich fundamenteel van
//   S4 (afnemer-situatie), waar `lrAfhankelijk: true` op stap-niveau
//   staat en de situatie zelf altijd zichtbaar is.
//
// Spec-verankering (geverifieerd 2026-07-10):
//   - iwlz-specs/leveringsregister-1/graphql/notificaties/
//     NIEUW_VERZOEKAANBIEDER_AANBIEDER.md (eventType + subjectList-vorm)
//   - iwlz-specs/leveringsregister-1/graphql/queries/aanbieder/
//     QLR-0002-ZA.md (vervolgraadpleeg-template, verplichte variabelen,
//     volledige veldset incl. `verzoek` en `levering.client.bsn`)
//   - iwlz-specs/leveringsregister-1/raadplegen/use-cases/UCLR-0002.md
//   - iwlz-specs/generiek/schema.md (netwerkpunt.graphql IDTypeEnum: AGB)
//
// Casuïstiek-naam ("Aanmelden als aanbieder / verzoekaanbieder"):
// afgeleid van QLR-0002-ZA + UCLR-0002 spec-context — de leverancier
// meldt zich aan als aanbieder voor een verzoek dat het ZK heeft
// uitgezet. Dit is de eerste beweging in het regionaal-bemiddelingsproces
// van bronhouder-kant.
// ═══════════════════════════════════════════════════════════════════

'use strict';

// QLR-0002-ZA — LETTERLIJK uit
// iwlz-specs/leveringsregister-1/graphql/queries/aanbieder/QLR-0002-ZA.md.
// Alleen bron-header-comments (`# QLR-0002-ZA.graphql / Query voor aanbieders /
// Verplichte input: ...`) en de body-comment (`# De overige nodes mogen niet
// worden opgevraagd, via dit verzoek.`) uit de spec-template zijn weggelaten
// — conform de conventie in flow-za-01/02/07. Alle overige tekens (whitespace,
// nesting, veldnamen) zijn bit-identiek aan de spec-bron.
//
// Herstel-annotatie ITEM-0086 test-iteratie 1 (test-rapport 2026-07-10):
// eerdere shape had `levering{}` als sibling van `verzoek{}` op root-niveau
// van `verzoekAanbieder`, en bevatte `vaststellingMoment` en `sleuteldatum`
// die op `VerzoekAanbieder` NIET bestaan (schema-verificatie in
// services/leveringsregister/src/schema.js regels 215-234). Herstel:
//   1. `levering` verplaatst naar BINNEN `verzoek{}` (spec + LR-schema).
//   2. Niet-spec-velden `vaststellingMoment` + `sleuteldatum` verwijderd.
//   3. Spec-velden aangevuld: `toewijzingEinddatum`, `toewijzingPercentage`,
//      `opname` op verzoekAanbieder-root; `toewijzingSoort`, `volume`,
//      `eenheid`, `frequentie`, `doelmatig`, `toeslagreden`, `verantwoord`,
//      en de `verzoekAanbieders{}`-sub-node in `verzoek{}`.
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

// ITEM-0099 fase 2a — signatuur `definitie(params = {})` maakt casus/AGB
// parametriseerbaar. Bij ontbreken vallen we terug op de default (`01A` /
// `09090001` = Dennenrust) zodat de registry en de bestaande conformiteit-
// launcher regressievrij blijven. De runners lezen `flow.fixtureRef` en
// `flow.virtueleZaAgb` letterlijk; hier hoeft niets aan de aanroepketen te
// veranderen.
function definitie(params = {}) {
  const { fixtureRef = '01A', virtueleZaAgb = '09090001' } = params;
  return {
    id:            'S7-AANMELDEN-VERZOEKAANBIEDER',
    beschrijving:  'Aanmelden als aanbieder (verzoekaanbieder)',
    fixtureRef,
    // Situatie-niveau LR-schakelaar (architectuurdoc §5.3): S7 is inherent
    // LR-gebonden — bij LR-uit wordt de hele situatie verborgen in de
    // keuzelijsten. Onderscheidt zich van S4 (stap-niveau).
    lrAfhankelijk: true,
    virtueleZaAgb,
    volgorde:      'strikt',
    tijdvensterMs: 15000,
    intern:        false,
    // ITEM-0086 — nieuw `spoor`-veld: markeert dit als bronhouder-situatie.
    // De launcher-UI schakelt hierop naar de "Luister-sessie"-modus i.p.v.
    // de opvang-run-modus (Zone 2).
    spoor:         'bronhouder',
    // Trigger die de sandbox VERWACHT te ontvangen van de leverancier.
    // GEEN `verwachteRaadplegingen` (geen inbound raadplegingen op sandbox);
    // wel `bronhouderRaadpleging` (outbound van sandbox naar leverancier-LR).
    // Registry accepteert triggers[] met lege verwachteRaadplegingen.
    triggers: [
      {
        trigger:        'NIEUW_VERZOEKAANBIEDER_AANBIEDER',
        recordIdPrefix: 'VerzoekAanbieder',
        verwachteRaadplegingen: [],
      },
    ],
    // ITEM-0086 — nieuwe registry-veld `bronhouderRaadpleging`:
    // spec-conforme QLR-0002-ZA-aanroep die de sandbox NAAR de leverancier-
    // LR stuurt na ontvangst van een geldige notificatie. De bronhouder-
    // runner (bronhouder-runner.js) leest dit veld letterlijk.
    bronhouderRaadpleging: {
      queryId:      'QLR-0002-ZA',
      register:     'lr',
      operatienaam: 'VerzoekAanbieder',
      // Spec-verplichte input: $verzoekAanbiederID + $aanbieder.
      // Data-chaining door de runner (ITEM-0121):
      //   $verzoekAanbiederID ← UUID uit subjectList[0].recordID
      //     (strip 'VerzoekAanbieder/'-prefix)
      //   $aanbieder          ← ontvangerID uit notificatie
      //
      // Waarom `ontvangerID` en NIET `afzenderID` (ITEM-0121):
      //   QLR-0002-ZA filtert op `aanbieder: {eq: $aanbieder}` = de AGB van
      //   de aanbieder die raadpleegt (de ontvanger van de notificatie —
      //   d.w.z. `ontvangerID`). `afzenderID` is de AGB van de bronhouder-
      //   aanbieder die de notificatie verstuurt (spec:
      //   NIEUW_VERZOEKAANBIEDER_AANBIEDER.md, instructie "Stel de
      //   notificatie op voor: de aanbieder die geregistreerd is onder
      //   `aanbieder` in `VerzoekAanbieder`" — dat is de ontvanger).
      //   In single-aanbieder-scenario's (afzender=ontvanger) viel dit
      //   samen; in multi-aanbieder-scenario's (casus-02 ref-lr:
      //   afzender=09090002 De Molen, ontvanger=09090003 Zeezorg) leverde
      //   de afzenderID-variant een lege array → response_ongeldig.
      verplichteVariabelen: ['verzoekAanbiederID', 'aanbieder'],
      queryTemplate:        QLR_0002_ZA,
      // ITEM-0121 — generieke dataChaining (in plaats van legacy runner-pad).
      // Bron per variabele + optionele stripPrefix; zie
      // bronhouder-runner.js chainVariabelen().
      dataChaining: {
        verzoekAanbiederID: { bron: 'recordID', stripPrefix: 'VerzoekAanbieder/' },
        aanbieder:          { bron: 'ontvangerID' },
      },
      // correlatieVars is spec-conforme naam van de sleutel(s) waaronder de
      // sandbox de response toetst. Beide sleutels MOETEN matchen: als
      // meerdere aanbieder-records terugkomen selecteert de runner het
      // element met dezelfde `verzoekAanbiederID` én `aanbieder` als de
      // notificatie afleidde.
      correlatieVars: ['verzoekAanbiederID', 'aanbieder'],
      // Backward-compat: correlatieVar (enkelvoud) wordt door de runner als
      // fallback gebruikt wanneer correlatieVars ontbreekt.
      correlatieVar: 'verzoekAanbiederID',
    },
  };
}

module.exports = {
  definitie,
  QLR_0002_ZA,
};
