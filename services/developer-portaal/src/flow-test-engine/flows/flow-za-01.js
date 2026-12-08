// ═══════════════════════════════════════════════════════════════════
// flow-za-01.js — Nieuwe bemiddelingspecificatie (ITEM-0073 AC-15)
// ───────────────────────────────────────────────────────────────────
// FLOW-ZA-01: sandbox triggert NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER;
// de virtuele ZA:
//   1. raadpleegt QBR-0001-ZA — levert wlzIndicatieID (chain-out)
//   2. raadpleegt QBR-0003-ZA (of QBR-0002-ZA als toewijzingEinddatum is
//      gezet in de fixture — bv. casus 03B-1, 06B-1, 14, 15B)
//   3. raadpleegt QIR-0002-ZA — cross-register BR→IR met wlzIndicatieID
//      uit stap 1
//
// Bronnen (verifieerd tegen iwlz-specs/):
//   - iwlz-specs/bemiddelingsregister-1/raadplegen/use-cases/UCBR-0001.md
//     "altijd 2 bevragingen"
//   - iwlz-specs/bemiddelingsregister-1/raadplegen/use-cases/UCBR-0002_3.md
//   - iwlz-specs/indicatieregister-2/raadplegen/use-cases/UCIR-0002.md
//   - QBR-0001-ZA.md / QBR-0002-ZA.md / QBR-0003-ZA.md / QIR-0002-ZA.md
//     (query-templates letterlijk uit .graphql — leidend per hiërarchie
//      hoog → laag in CLAUDE.md)
//
// QA-pre nr 1: variabelenset-verschil tussen QBR-0002-ZA (6 verplichte
// variabelen, met toewijzingEinddatum) en QBR-0003-ZA (5 verplichte
// variabelen, zonder). De varianteKiezer bepaalt op basis van de
// fixture-data welke variant gekozen wordt.
// ═══════════════════════════════════════════════════════════════════

'use strict';

// Templates letterlijk uit iwlz-specs/bemiddelingsregister-1/graphql/queries/
// zorgaanbieder/QBR-000*-ZA.md (verifieerbaar). Comments zijn weggelaten.

const QBR_0001_ZA = `query Bemiddelingspecificatie(
  $bemiddelingspecificatieID: UUID!
  $instelling: String!
) {
  bemiddelingspecificatie(
    where: {
      bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }
      instelling: { eq: $instelling }
    }
  ) {
    bemiddelingspecificatieID
    leveringsvorm
    zzpCode
    toewijzingIngangsdatum
    toewijzingEinddatum
    instelling
    uitvoerendZorgkantoor
    vaststellingMoment
    percentage
    opname
    redenIntrekking
    etmalen
    instellingBestemming
    soortToewijzing
    bemiddeling {
      bemiddelingID
      wlzIndicatieID
      verantwoordelijkZorgkantoor
      verantwoordelijkheidIngangsdatum
      verantwoordelijkheidEinddatum
      client {
        bsn
        clientID
        taal
        communicatievorm
        huisarts
        leefeenheid
      }
    }
  }
}`;

const QBR_0003_ZA = `query Bemiddelingspecificatie(
  $bemiddelingspecificatieID: UUID!
  $instelling: String!
  $toewijzingIngangsdatum: Date!
  $vaststellingMoment: DateTime!
  $dagVaststellingMoment: Date!
) {
  bemiddelingspecificatie(
    where: {
      bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }
      instelling: { eq: $instelling }
      toewijzingIngangsdatum: { eq: $toewijzingIngangsdatum }
      vaststellingMoment: { eq: $vaststellingMoment }
      toewijzingEinddatum: { eq: null }
    }
  ) {
    bemiddelingspecificatieID
    leveringsvorm
    zzpCode
    toewijzingIngangsdatum
    toewijzingEinddatum
    instelling
    uitvoerendZorgkantoor
    vaststellingMoment
    percentage
    opname
    redenIntrekking
    etmalen
    instellingBestemming
    soortToewijzing
    bemiddeling {
      bemiddelingID
      wlzIndicatieID
      verantwoordelijkZorgkantoor
      verantwoordelijkheidIngangsdatum
      verantwoordelijkheidEinddatum
      client {
        bsn
        contactpersoon(
          where: {
            and: [
              {
                or: [
                  { einddatum: { eq: null } }
                  { einddatum: { gte: $toewijzingIngangsdatum } }
                  { einddatum: { gte: $dagVaststellingMoment } }
                ]
              }
            ]
          }
        ) {
          contactpersoonID
          relatienummer
          volgorde
          soortRelatie
          rol
          relatie
          geslachtsnaam
          voorvoegselGeslachtsnaam
          partnernaam
          voorvoegselPartnernaam
          voornamen
          voorletters
          roepnaam
          naamgebruik
          geslacht
          geboortedatum
          geboortedatumgebruik
          ingangsdatum
          einddatum
          contactgegevens(
            where: {
              and:  [
                {
                  or: [
                    { einddatum: { eq: null } }
                    { einddatum: { gte: $toewijzingIngangsdatum } }
                    { einddatum: { gte: $dagVaststellingMoment } }
                  ]
                }
              ]
            }
          ) {
            contactpersoonContactgegevensID
            adressoort
            straatnaam
            huisnummer
            huisletter
            huisnummertoevoeging
            postcode
            plaatsnaam
            land
            aanduidingWoonadres
            emailadres
            telefoonnummer01
            landnummer01
            telefoonnummer02
            landnummer02
            ingangsdatum
            einddatum
          }
        }
        leefeenheid
        huisarts
        communicatievorm
        taal
        contactgegevens(
          where: {
            and: [
              {
                or: [
                  { einddatum: { eq: null } }
                  { einddatum: { gte: $toewijzingIngangsdatum } }
                  { einddatum: { gte: $dagVaststellingMoment } }
                ]
              }
            ]
          }
        ) {
          clientContactgegevensID
          adressoort
          straatnaam
          huisnummer
          huisletter
          huisnummertoevoeging
          postcode
          plaatsnaam
          land
          aanduidingWoonadres
          emailadres
          telefoonnummer01
          landnummer01
          telefoonnummer02
          landnummer02
          ingangsdatum
          einddatum
        }
        clientID
      }
      bemiddelingspecificatie(
        where: {
          and: [
            {
              or: [
                { toewijzingEinddatum: { eq: null } }
                { toewijzingEinddatum: { gte: $toewijzingIngangsdatum } }
                { toewijzingEinddatum: { gte: $dagVaststellingMoment } }
              ]
            }
          ]
        }
      ) {
        bemiddelingspecificatieID
        leveringsvorm
        zzpCode
        toewijzingIngangsdatum
        toewijzingEinddatum
        instelling
        uitvoerendZorgkantoor
        vaststellingMoment
        percentage
        opname
        redenIntrekking
        etmalen
        instellingBestemming
        soortToewijzing
      }
      regiehouder(
          where: {
            and: [
              {
                or: [
                  { einddatum: { eq: null } }
                  { einddatum: { gte: $toewijzingIngangsdatum } }
                  { einddatum: { gte: $dagVaststellingMoment } }
                ]
              }
            ]
          }
        ) {
          regiehouderID
          instelling
          ingangsdatum
          einddatum
          regierol
        }
    }
  }
}`;

// QBR-0002-ZA — 6 verplichte variabelen (met toewijzingEinddatum, QA-pre nr 1).
// Verschil met QBR-0003-ZA: (a) 6e variabele $toewijzingEinddatum: Date!;
// (b) waar-clause gebruikt `{ eq: $toewijzingEinddatum }` i.p.v. `{ eq: null }`;
// (c) extra `{ ingangsdatum: { ngt: $toewijzingEinddatum } }` in de nested
// datumfilters.
const QBR_0002_ZA = `query Bemiddelingspecificatie(
  $bemiddelingspecificatieID: UUID!
  $instelling: String!
  $toewijzingIngangsdatum: Date!
  $vaststellingMoment: DateTime!
  $dagVaststellingMoment: Date!
  $toewijzingEinddatum: Date!
) {
  bemiddelingspecificatie(
    where: {
      bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }
      instelling: { eq: $instelling }
      toewijzingIngangsdatum: { eq: $toewijzingIngangsdatum }
      vaststellingMoment: { eq: $vaststellingMoment }
      toewijzingEinddatum: { eq: $toewijzingEinddatum }
    }
  ) {
    bemiddelingspecificatieID
    leveringsvorm
    zzpCode
    toewijzingIngangsdatum
    toewijzingEinddatum
    instelling
    uitvoerendZorgkantoor
    vaststellingMoment
    percentage
    opname
    redenIntrekking
    etmalen
    instellingBestemming
    soortToewijzing
    bemiddeling {
      bemiddelingID
      wlzIndicatieID
      verantwoordelijkZorgkantoor
      verantwoordelijkheidIngangsdatum
      verantwoordelijkheidEinddatum
      client {
        bsn
        contactpersoon(
          where: {
            and: [
              {
                or: [
                  { einddatum: { eq: null } }
                  { einddatum: { gte: $toewijzingIngangsdatum } }
                  { einddatum: { gte: $dagVaststellingMoment } }
                ]
              }
              { ingangsdatum: { ngt: $toewijzingEinddatum } }
            ]
          }
        ) {
          contactpersoonID
          relatienummer
          volgorde
          soortRelatie
          rol
          relatie
          geslachtsnaam
          voorvoegselGeslachtsnaam
          partnernaam
          voorvoegselPartnernaam
          voornamen
          voorletters
          roepnaam
          naamgebruik
          geslacht
          geboortedatum
          geboortedatumgebruik
          ingangsdatum
          einddatum
          contactgegevens(
            where: {
              and: [
                {
                  or: [
                    { einddatum: { eq: null } }
                    { einddatum: { gte: $toewijzingIngangsdatum } }
                    { einddatum: { gte: $dagVaststellingMoment } }
                  ]
                }
                { ingangsdatum: { ngt: $toewijzingEinddatum } }
              ]
            }
          ) {
            contactpersoonContactgegevensID
            adressoort
            straatnaam
            huisnummer
            huisletter
            huisnummertoevoeging
            postcode
            plaatsnaam
            land
            aanduidingWoonadres
            emailadres
            telefoonnummer01
            landnummer01
            telefoonnummer02
            landnummer02
            ingangsdatum
            einddatum
          }
        }
        leefeenheid
        huisarts
        communicatievorm
        taal
        contactgegevens(
          where: {
            and: [
              {
                or: [
                  { einddatum: { eq: null } }
                  { einddatum: { gte: $toewijzingIngangsdatum } }
                  { einddatum: { gte: $dagVaststellingMoment } }
                ]
              }
              { ingangsdatum: { ngt: $toewijzingEinddatum } }
            ]
          }
        ) {
          clientContactgegevensID
          adressoort
          straatnaam
          huisnummer
          huisletter
          huisnummertoevoeging
          postcode
          plaatsnaam
          land
          aanduidingWoonadres
          emailadres
          telefoonnummer01
          landnummer01
          telefoonnummer02
          landnummer02
          ingangsdatum
          einddatum
        }
        clientID
      }
      bemiddelingspecificatie(
        where: {
          and: [
            {
              or: [
                { toewijzingEinddatum: { eq: null } }
                { toewijzingEinddatum: { gte: $toewijzingIngangsdatum } }
                { toewijzingEinddatum: { gte: $dagVaststellingMoment } }
              ]
            }
            { toewijzingIngangsdatum: { ngt: $toewijzingEinddatum } }
          ]
        }
      ) {
        bemiddelingspecificatieID
        leveringsvorm
        zzpCode
        toewijzingIngangsdatum
        toewijzingEinddatum
        instelling
        uitvoerendZorgkantoor
        vaststellingMoment
        percentage
        opname
        redenIntrekking
        etmalen
        instellingBestemming
        soortToewijzing
      }
      regiehouder(
        where: {
          and: [
            {
              or: [
                { einddatum: { eq: null } }
                { einddatum: { gte: $toewijzingIngangsdatum } }
                { einddatum: { gte: $dagVaststellingMoment } }
              ]
            }
            { ingangsdatum: { ngt: $toewijzingEinddatum } }
          ]
        }
      ) {
        regiehouderID
        instelling
        ingangsdatum
        einddatum
        regierol
      }
    }
  }
}`;

// QIR-0002-ZA — LETTERLIJKE volledige spec-template uit
// iwlz-specs/indicatieregister-2/graphql/queries/zorgaanbieder/QIR-0002-ZA.md
// (versie 1.0.0 — 2025-03-06, bron-opgehaald 2026-07-05). UCIR-0002 vereist
// "alle klassen/nodes"; eerdere subset in ITEM-0073 fase C miste 6 sub-
// entiteiten (beperking, stoornis, stoornisScore, wzd, client.contactGegevens,
// client.contactPersoon). QA-final-bevinding: hersteld op de spec.
// De mock-SDL (services/developer-portaal/mock-schemas/ir.graphql) bevat
// alle bijhorende types; ontbrekende fixture-data resolvet schema-valide
// als null / [] (velden zijn nullable in het schema).
const QIR_0002_ZA = `query WlzIndicatie(
    $wlzIndicatieID: UUID!
) {
    wlzIndicatie(
        where: {
            wlzindicatieID: {eq: $wlzIndicatieID}
        }
    ) {
        wlzindicatieID
        bsn
        besluitnummer
        soortWlzindicatie
        afgiftedatum
        ingangsdatum
        einddatum
        meerzorg
        initieelVerantwoordelijkZorgkantoor
        vervaldatum
        commentaar
        grondslag {
            grondslagID
            grondslag
            volgorde
        }
        geindiceerdZorgzwaartepakket {
            geindiceerdZorgzwaartepakketID
            zzpCode
            ingangsdatum
            einddatum
            voorkeurClient
            instellingVoorkeur
            financiering
            commentaar
        }
        beperking {
            beperkingID
            categorie
            duur
            commentaar
            beperkingScore {
                beperkingScoreID
                beperkingVraag
                beperkingScore
                commentaar
            }
        }
        stoornis {
            stoornisID
            grondslag
            diagnoseCodelijst
            diagnoseSubCodelijst
            ziektebeeldStoornis
            prognose
            commentaar
        }
        stoornisScore {
            stoornisScoreID
            stoornisVraag
            stoornisScore
            commentaar
        }
        wzd {
            wzdID
            wzdVerklaring
            ingangsdatum
            einddatum
        }
        client {
            clientID
            bsn
            geheimeClient
            geboorteDatum
            geboortedatumGebruik
            geslacht
            burgerlijkeStaat
            geslachtsnaam
            voorvoegselGeslachtsnaam
            partnernaam
            voorvoegselPartnernaam
            voornamen
            roepnaam
            voorletters
            naamGebruik
            leefeenheid
            agbcodeHuisarts
            communicatieVorm
            taal
            commentaar
            contactGegevens {
                contactGegevensID
                adres {
                    adresID
                    adresSoort
                    straatnaam
                    huisnummer
                    huisletter
                    huisnummerToevoeging
                    postcode
                    plaatsnaam
                    landCode
                    aanduidingWoonadres
                    ingangsdatum
                    einddatum
                }
                email {
                    emailID
                    emailadres
                    ingangsdatum
                    einddatum
                }
                telefoon {
                    telefoonID
                    telefoonnummer
                    landnummer
                    ingangsdatum
                    einddatum
                }
            }
            contactPersoon {
                contactPersoonID
                relatieNummer
                volgorde
                soortRelatie
                rol
                relatie
                voornamen
                roepnaam
                voorletters
                geslachtsnaam
                voorvoegselGeslachtsnaam
                partnernaam
                voorvoegselPartnernaam
                naamGebruik
                geslacht
                geboorteDatum
                geboortedatumGebruik
                ingangsdatum
                einddatum
                contactGegevens {
                    contactGegevensID
                    adres {
                        adresID
                        adresSoort
                        straatnaam
                        huisnummer
                        huisletter
                        huisnummerToevoeging
                        postcode
                        plaatsnaam
                        landCode
                        aanduidingWoonadres
                        ingangsdatum
                        einddatum
                    }
                    email {
                        emailID
                        emailadres
                        ingangsdatum
                        einddatum
                    }
                    telefoon {
                        telefoonID
                        telefoonnummer
                        landnummer
                        ingangsdatum
                        einddatum
                    }
                }
            }
        }
    }
}`;

// varianteKiezer: bepaalt op basis van fixture-data (via context) welke
// variant genomen wordt voor stap 2. Als toewijzingEinddatum ingevuld
// is, dan is QBR-0002-ZA (met einddatum-filter) de juiste; anders
// QBR-0003-ZA (met einddatum: null-filter).
function stap2VarianteKiezer(ctx) {
  if (ctx?.fixtureData?.toewijzingEinddatum) return 'QBR-0002-ZA';
  return 'QBR-0003-ZA';
}

// ITEM-0077 Fase 1 — variantHerkenner voor opvang-modus.
// Simulatie kiest via `stap2VarianteKiezer(ctx)` op fixture-data; opvang-
// modus classificeert een INBOUND request-body. Onderscheid: QBR-0002-ZA
// heeft $toewijzingEinddatum als verplichte variabele; QBR-0003-ZA niet.
// Als `variables.toewijzingEinddatum` aanwezig én non-null is → QBR-0002-ZA;
// anders (afwezig of null) → QBR-0003-ZA.
function stap2VariantHerkenner(request) {
  const v = request?.variables;
  if (v && v.toewijzingEinddatum != null) return 'QBR-0002-ZA';
  return 'QBR-0003-ZA';
}

function definitie() {
  return {
    id:            'FLOW-ZA-01',
    beschrijving:  'Direct opname bij voorkeuraanbieder: nieuwe toewijzing',
    trigger:       'NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER',
    fixtureRef:    '01A',
    lrAfhankelijk: false,
    virtueleZaAgb: '09090001',
    // ITEM-0077 Fase 1 — opvang-contract additief.
    // Simulatie negeert `volgorde` / `correlatieVar` / `variantHerkenner`;
    // de opvang-runner (ITEM-0077 Fase 4) leest ze om inbound leverancier-
    // requests strikt in-volgorde aan de lopende run te koppelen.
    volgorde:      'strikt',
    // ITEM-0083 (Optie A) — atoom-flow is een interne bouwsteen. Blijft in
    // de registry en werkt via /api/opvang/run, maar verdwijnt uit de user-
    // facing keuzelijsten in de conformiteit-launcher (S1/S2/S3 tonen het
    // atoom aan de leverancier als onderdeel van een bedrijfssituatie).
    intern:        true,
    verwachteRaadplegingen: [
      {
        queryId:              'QBR-0001-ZA',
        register:             'br',
        operatienaam:         'Bemiddelingspecificatie',
        verplichteVariabelen: ['bemiddelingspecificatieID', 'instelling'],
        queryTemplate:        QBR_0001_ZA,
        chainOutput: {
          field:     'bemiddelingspecificatie[0].bemiddeling.wlzIndicatieID',
          targetVar: 'wlzIndicatieID',
        },
        // Stap 1 correleert op de recordID uit de trigger (Bemiddeling-
        // specificatie/{id}); leverancier stuurt die als $bemiddelingspecificatieID.
        correlatieVar: 'bemiddelingspecificatieID',
      },
      {
        // Stap 2: overlappende/informatieve BS — QBR-0003-ZA of QBR-0002-ZA
        // conform UCBR-0002_3. Variant-kiezer op fixture.
        queryId:              'QBR-0003-ZA|QBR-0002-ZA',
        register:             'br',
        operatienaam:         'Bemiddelingspecificatie',
        // In het variant-model gebruikt de runner de verplichteVariabelen
        // van de gekozen variant. De vermelding op het top-level is
        // documentair.
        verplichteVariabelen: ['bemiddelingspecificatieID', 'instelling',
                               'toewijzingIngangsdatum', 'vaststellingMoment',
                               'dagVaststellingMoment'],
        queryTemplate:        QBR_0003_ZA,
        varianten: [
          {
            queryId:              'QBR-0003-ZA',
            verplichteVariabelen: ['bemiddelingspecificatieID', 'instelling',
                                   'toewijzingIngangsdatum', 'vaststellingMoment',
                                   'dagVaststellingMoment'],
            queryTemplate:        QBR_0003_ZA,
          },
          {
            queryId:              'QBR-0002-ZA',
            verplichteVariabelen: ['bemiddelingspecificatieID', 'instelling',
                                   'toewijzingIngangsdatum', 'vaststellingMoment',
                                   'dagVaststellingMoment', 'toewijzingEinddatum'],
            queryTemplate:        QBR_0002_ZA,
          },
        ],
        varianteKiezer: stap2VarianteKiezer,
        // Stap 2 gebruikt dezelfde correlatiesleutel als stap 1; de opvang-
        // runner houdt via `cursorIndex` bij dat stap 2 de volgende entry
        // krijgt (niet dezelfde als stap 1). Variant-herkenning op body-
        // inhoud: aanwezigheid van $toewijzingEinddatum onderscheidt 0002 vs 0003.
        correlatieVar:    'bemiddelingspecificatieID',
        variantHerkenner: stap2VariantHerkenner,
      },
      {
        queryId:              'QIR-0002-ZA',
        register:             'ir',
        operatienaam:         'WlzIndicatie',
        // Cross-register: geen agbcode als input (autorisatie via PDP-PIP);
        // sla autorisatieparameter-check over.
        verplichteVariabelen: ['wlzIndicatieID'],
        autorisatieVar:       null,
        queryTemplate:        QIR_0002_ZA,
        // Stap 3 correleert op de gechainde wlzIndicatieID uit stap 1.
        correlatieVar: 'wlzIndicatieID',
      },
    ],
  };
}

module.exports = {
  definitie,
  QBR_0001_ZA,
  QBR_0002_ZA,
  QBR_0003_ZA,
  QIR_0002_ZA,
  stap2VarianteKiezer,
  stap2VariantHerkenner,
};
