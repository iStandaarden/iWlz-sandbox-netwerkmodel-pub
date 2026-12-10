// ═══════════════════════════════════════════════════════════════════
// lean-gql-playground.js , vereenvoudigde GraphQL Playground (lean)
// ───────────────────────────────────────────────────────────────────
// Twee uitvoermodi (ITEM-0068 sectie 3):
//   1. "pep"  , via bestaand BFF /api/gql/uitvoer → PEP → register
//              (spec-conform, token wordt automatisch geregeld)
//   2. "mock" , rechtstreeks naar /mock/:register/graphql, geen auth
//
// De volledige Playground (gql-playground.js) blijft ongewijzigd; deze
// module heeft een eigen inline CURATED_QUERIES-tabel en importeert
// niets uit die andere module.
//
// Init-naam MOET init_lean_gql_playground zijn (app.js r166:
//   window[`init_${pageName.replace(/-/g, '_')}`]).
//
// ITEM-0151 (Fase 3 lean-samenhang) , casus-gedreven:
//   • kiezers per casus + vraag (uitklapbaar, gewone taal)
//   • variabelen datagestuurd uit /api/voorbeelddata per casus
//   • herkomst-labels per veld (record-ID vs rol-variabele)
//   • "Jouw rol" + "Verwacht"-regel datagestuurd
//   • deep-link ?casus= met vaste kiezer-fallback-volgorde
//   • casus-/query-wissel met highlight-fade + bevestigingsvraag bij
//     handmatig bewerkte velden
// ═══════════════════════════════════════════════════════════════════

// ── Double-load guard: app.js voegt de JS elke keer opnieuw toe ─────
// In node (unit-tests) is `window` niet gedefinieerd; dan slaan we de
// guard over en gaat de body normaal door zodat module.exports gevuld
// wordt.
if (typeof window !== 'undefined' && window._leanGqlLoaded) {
  window.init_lean_gql_playground = window._leanGqlInitFn || function () {};
} else {
if (typeof window !== 'undefined') window._leanGqlLoaded = true;

// ── Curated queries (ITEM-0189) ────────────────────────────────────
// Zeven spec-conforme zorgaanbieder-queries, letterlijk gekopieerd uit
// de gepubliceerde spec-templates in `iwlz-specs/<productset>/graphql/
// queries/<actor>/<code>.md` (inclusief comment-header). Werkt op zowel
// PEP als mock; velden zonder fixture-data mogen null retourneren
// (AC13).
//
// SPEC-FREEZE (AC9): elke query-tekst is bit-identiek gefreezed. De
// unit-test lean-gql-playground.test.js asserteert per entry een SHA-
// 256 snapshot; elke wijziging (inclusief witruimte) maakt de test
// rood. Wijzigingen alléén na expliciete spec-audit met een correctie-
// ticket.
//
// De set (ITEM-0189):
//   - QBR-0001-ZA: basis-toewijzing van de eigen instelling
//   - QBR-0002-ZA: toewijzing met einddatum (afgelopen)
//   - QBR-0003-ZA: toewijzing zonder einddatum (lopend)
//   - QBR-0009-ZAr: regierol van de eigen instelling
//   - QIR-0002-ZA: Wlz-indicatie van de cliënt
//   - QLR-0001-ZA: levering-status via informatieve bemiddelingspec.
//   - QLR-0002-ZA: verzoek dat aan de aanbieder is aangeboden
//
// Default-variabelen zijn de waarden uit de fixture-set (ITEM-0069)
// voor casus 01A (heer Visser, Dennenrust, 5508). Casus-specifieke
// invulling gebeurt via variabelenVoorCasus + pepReceptVoorCasus.
const CURATED_QUERIES = {
  'BR-ZA-QBR0001': {
    label: 'BR · ZA , bemiddelingspecificatie (basis)',
    register: 'br',
    pepRecept: { doelOrganisatieId: '5508', functionaliteit: 'REGISTER', afzenderOrganisatieId: '09090001' },
    query: `# QBR-0001-ZA.graphql
# Query voor Zorgaanbieder op Bemiddelingsregister
# Verplichte input:
#   - bemiddelingspecificatieID = te raadplegen bemiddelingsspecificatie
#   - agbcode instelling = eigen agbcode raadpleger

query Bemiddelingspecificatie(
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
      # Overige Bemiddelingspecificaties van de bemiddeling mag je niet ophalen zonder datumfilter - zie QBR-0002-ZA.graphql
      client {
        bsn
        clientID
        taal
        communicatievorm
        huisarts
        leefeenheid
        # Sub entiteiten van de client mag je niet ophalen zonder datumfilter - zie QBR-0002-ZA.graphql
      }
    }
  }
}`,
    variables: {
      bemiddelingspecificatieID: '66666666-6666-6666-6666-001000000001',
      instelling: '09090001',
    },
  },

  'BR-ZA-QBR0002': {
    label: 'BR · ZA , bemiddelingspecificatie met einddatum',
    register: 'br',
    pepRecept: { doelOrganisatieId: '5508', functionaliteit: 'REGISTER', afzenderOrganisatieId: '09090001' },
    query: `# QBR-0002-ZA.graphql
# Query voor Zorgaanbieder op Bemiddelingsregister
# Verplichte input:
#   - bemiddelingspecificatieID
#   - agbcode instelling
#   - toewijzing Ingangsdatum bijv. 2020-02-19
#   - vaststelling moment bijv. 2020-02-09T13:47:16.000+01:00
#   - dag vaststelling moment bijv. 2020-02-09
#   - toewijzing Einddatum bijv. 2024-03-17


# Query
query Bemiddelingspecificatie(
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
  }`,
    variables: {
      bemiddelingspecificatieID: '66666666-6666-6666-6666-001000000001',
      instelling: '09090001',
      toewijzingIngangsdatum: '2026-05-07',
      vaststellingMoment: '2026-05-07T09:00:00.000+02:00',
      dagVaststellingMoment: '2026-05-07',
      toewijzingEinddatum: '2026-08-15',
    },
  },

  'BR-ZA-QBR0003': {
    label: 'BR · ZA , bemiddelingspecificatie zonder einddatum',
    register: 'br',
    pepRecept: { doelOrganisatieId: '5508', functionaliteit: 'REGISTER', afzenderOrganisatieId: '09090001' },
    query: `# QBR-0003-ZA.grapql
# Query voor Zorgaanbieder op Bemiddelingsregister
# Verplichte input:
#   - bemiddelingspecificatieID - eigen bemiddelingsspecificatie
#   - agbcode instelling
#   - toewijzing Ingangsdatum bijv. 2020-02-19
#   - vaststelling moment bijv. 2020-02-09T13:47:16.000+01:00
#   - dag vaststelling moment bijv. 2020-02-09


query Bemiddelingspecificatie(
  $bemiddelingspecificatieID: UUID!
  $instelling: String!
  $toewijzingIngangsdatum: Date!
  $vaststellingMoment: DateTime!
  $dagVaststellingMoment: Date!

) {
  # Eigen bemiddelingspecificatie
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
    # Bemiddeling
    bemiddeling {
      bemiddelingID
      wlzIndicatieID
      verantwoordelijkZorgkantoor
      verantwoordelijkheidIngangsdatum
      verantwoordelijkheidEinddatum
      # Client
      client {
        bsn
        # Contactpersoon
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
          # Contactgegevens Contactpersoon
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
        # Contactgegevens Client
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
      # Overlappende bemiddelingspecificaties (informatieve zorgtoewijzingen)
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
}`,
    variables: {
      bemiddelingspecificatieID: '66666666-6666-6666-6666-001000000001',
      instelling: '09090001',
      toewijzingIngangsdatum: '2026-05-07',
      vaststellingMoment: '2026-05-07T09:00:00.000+02:00',
      dagVaststellingMoment: '2026-05-07',
    },
  },

  'BR-ZA-QBR0009r': {
    label: 'BR · ZA , regiehouder van de eigen instelling',
    register: 'br',
    pepRecept: { doelOrganisatieId: '5508', functionaliteit: 'REGISTER', afzenderOrganisatieId: '09090001' },
    query: `# QBR-0009-ZAr.graphql
# Query voor Zorgaanbieder op Bemiddelingsregister
# Verplichte input:
#   - regiehouderID = te raadplegen Regiehouder
#   - agbcode instelling = eigen agbcode raadpleger

query Regiehouder(
  $regiehouderID: UUID!
  $instelling: String!
) {
  regiehouder(
    where: {
      regiehouderID: { eq: $regiehouderID }
      instelling: { eq: $instelling }
    }
  ) {
    regiehouderID
    instelling
    ingangsdatum
    einddatum
    regierol
    bemiddeling {
      bemiddelingID
      wlzIndicatieID
      verantwoordelijkZorgkantoor
      verantwoordelijkheidIngangsdatum
      verantwoordelijkheidEinddatum
      # Sub entiteiten van de bemiddeling mag je niet ophalen zonder datumfilter - zie QBR-0002-ZA.graphql
      client {
        bsn
        clientID
        taal
        communicatievorm
        huisarts
        leefeenheid
        # Sub entiteiten van de client mag je niet ophalen zonder datumfilter - zie QBR-0002-ZA.graphql
      }
    }
  }
}`,
    variables: {
      regiehouderID: '77777777-7777-7777-7777-001000000001',
      instelling: '09090001',
    },
  },

  'IR-ZA-QIR0002': {
    label: 'IR · ZA , Wlz-indicatie van de cliënt',
    register: 'ir',
    pepRecept: { doelOrganisatieId: 'CIZ', functionaliteit: 'REGISTER', afzenderOrganisatieId: '09090001' },
    query: `# QIR-0002-ZA.graphql
# Query voor zorgaanbieder
# Verplichte input:
#   - wlzIndicatieID = te raadplegen WlzIndicatie
# versie 1.0.0 - 2025-03-06

query WlzIndicatie(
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
}`,
    variables: {
      wlzIndicatieID: '22222222-2222-2222-2222-001000000001',
    },
  },

  'LR-ZA-QLR0001': {
    label: 'LR · ZA , levering via informatieve bemiddelingspecificatie',
    register: 'lr',
    pepRecept: { doelOrganisatieId: '09090005', functionaliteit: 'REGISTER', afzenderOrganisatieId: '09090001' },
    query: `# QLR-0001-ZA.graphql
# Query voor aanbieder op Leveringsregister, raadplegen status Levering informatieve bemiddelingspecificatie
# Verplichte input:

# - bemiddelingspecificatieIDInformatief


query Levering(
    $bemiddelingspecificatieIDInformatief: UUID!

) {
    levering(
        where: {
            bemiddelingspecificatieID: {eq: $bemiddelingspecificatieIDInformatief}
        }
    ){
        leveringID
        bemiddelingspecificatieID
        client{
            clientID
            bsn
        }
        leveringperiodes{
            leveringperiodeID
            ingangsdatum
            vaststellingMoment
            sleuteldatum
            einddatum
            beeindigingReden
            aanbiederBestemming
            behandelingperiodes{
                behandelingperiodeID
                ingangsdatum
                einddatum
            }
        }
        uitstelperiodes{
            uitstelperiodeID
            ingangsdatum
            vaststellingMoment
            reden
            leveringsstatus
            leveringsstatusClassificatie
            einddatum
        }
        afstel{
            afstelID
            afsteldatum
            vaststellingMoment
            reden
            aanbiederBestemming
        }
    }
}`,
    variables: {
      bemiddelingspecificatieIDInformatief: '66666666-6666-6666-6666-004000000002',
    },
  },

  'LR-ZA-QLR0002': {
    label: 'LR · ZA , verzoekAanbieder',
    register: 'lr',
    pepRecept: { doelOrganisatieId: '09090001', functionaliteit: 'REGISTER', afzenderOrganisatieId: '09090001' },
    query: `# QLR-0002-ZA.graphql
# Query voor aanbieders op Leveringsregister
# Verplichte input:
#   - verzoekAanbiederID
#   - agbcode aanbieder


query VerzoekAanbieder(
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
            # De overige nodes mogen niet worden opgevraagd, via dit verzoek.
        }
    }
}`,
    variables: {
      verzoekAanbiederID: '88888888-8888-8888-8888-002000000001',
      aanbieder: '09090001',
    },
  },
};

// Eigen-query-recepten per register (B9 tabel: "Eigen query , <reg>").
// Register → PEP-recept voor auto-token-fetch.
// UZOVI 5508 (VGZ Nijmegen, primaire regio ITEM-0069) , vervangt 5509.
// AGB '09090001' (Dennenrust, casus 01A) , vervangt de eerdere
// placeholder '12345678'.
const EIGEN_QUERY_RECEPT = {
  br: { doelOrganisatieId: '5508',     functionaliteit: 'REGISTER', afzenderOrganisatieId: '09090001' },
  ir: { doelOrganisatieId: 'CIZ',      functionaliteit: 'REGISTER', afzenderOrganisatieId: '09090001' },
  lr: { doelOrganisatieId: '09090001', functionaliteit: 'REGISTER', afzenderOrganisatieId: '5508' },
};

// PEP-endpoint per register , voor de "Toon request"-weergave in modus 1.
const PEP_ENDPOINT = (register) => `http://localhost:4004/${register}/graphql`;
const MOCK_ENDPOINT = (register) => `http://localhost:3010/mock/${register}/graphql`;

// ── ITEM-0189 , Vaste kiezer-volgorde (ITEM-0191: 7 → 6) ────────────
// Volgorde waarin de vraag-kiezer de zorgaanbieder-queries toont, én
// waarin de fallback zoekt naar een beschikbare query wanneer de
// gekozen casus niet beschikbaar is voor de huidige selectie.
//
// ITEM-0191 (C7): QBR-0002 en QBR-0003 worden aan de user gepresenteerd
// als ÉÉN gecombineerde vraag (presentatie-sleutel 'BR-ZA-QBR0002_0003').
// De runtime kiest datagestuurd tussen de twee CURATED_QUERIES-entries op
// basis van de aanwezigheid van toewijzingEinddatum. Zo blijft de SHA-
// freeze (C11) intact: CURATED_QUERIES bevat NOG STEEDS beide entries
// bit-identiek; alleen de presentatie- en selectie-laag wijzigt.
const QUERY_VOLGORDE = [
  'BR-ZA-QBR0001',
  'BR-ZA-QBR0002_0003',
  'BR-ZA-QBR0009r',
  'IR-ZA-QIR0002',
  'LR-ZA-QLR0001',
  'LR-ZA-QLR0002',
];

// ── ITEM-0189 , Gewone-taal-labels + code-tag ───────────────────────
// Elke query krijgt een gewone-taal-label met de QBR/QIR/QLR-code
// (zonder actor-suffix) als tag erachter. Bewuste keuze: geen jargon
// zonder uitleg, geen kale ID-namen. Alle queries zijn ZA-queries; de
// tekst noemt daarom niet de rol want die staat al in "Jouw rol".
//
// ITEM-0191 (C8): 'BR-ZA-QBR0002_0003' krijgt één label ontleend aan
// UCBR-0002_3 (use-case-titel: "Raadplegen van de eigen en overlappende
// Bemiddelingspecificatie(s) en overige informatie door de Zorgaanbieder").
// De tag combineert beide QBR-codes met een schuine streep.
const VRAAG_LABELS = {
  'BR-ZA-QBR0001':      { tekst: 'Welke toewijzing heb ik voor deze cliënt?',                     tag: 'QBR-0001' },
  'BR-ZA-QBR0002_0003': { tekst: 'Compleet overzicht: overlappende toewijzingen en contacten',    tag: 'QBR-0002/0003' },
  'BR-ZA-QBR0009r':     { tekst: 'Welke regierol heb ik voor deze cliënt?',                       tag: 'QBR-0009' },
  'IR-ZA-QIR0002':      { tekst: 'Welke indicatie heeft deze cliënt?',                            tag: 'QIR-0002' },
  'LR-ZA-QLR0001':      { tekst: 'Welke levering loopt er bij de andere aanbieder?',              tag: 'QLR-0001' },
  'LR-ZA-QLR0002':      { tekst: 'Welk verzoek is aan mij gericht?',                              tag: 'QLR-0002' },
};

// ── ITEM-0189 , Actor-typering per query ────────────────────────────
// Alle queries in de lean-set zijn zorgaanbieder-queries (ZA). Er is
// geen ZK-veld meer; jouwRolVoor leidt de AGB af uit de fixture.
// De gecombineerde presentatie-sleutel erft ook rol=ZA.
const QUERY_ACTOR = {
  'BR-ZA-QBR0001':      { rol: 'ZA', zkVeld: null },
  'BR-ZA-QBR0002':      { rol: 'ZA', zkVeld: null },
  'BR-ZA-QBR0003':      { rol: 'ZA', zkVeld: null },
  'BR-ZA-QBR0002_0003': { rol: 'ZA', zkVeld: null },
  'BR-ZA-QBR0009r':     { rol: 'ZA', zkVeld: null },
  'IR-ZA-QIR0002':      { rol: 'ZA', zkVeld: null },
  'LR-ZA-QLR0001':      { rol: 'ZA', zkVeld: null },
  'LR-ZA-QLR0002':      { rol: 'ZA', zkVeld: null },
};

// ── ITEM-0189 , Fixture-collectie per query (AC10 / AC14) ───────────
// Wélke collectie in /api/voorbeelddata bepaalt de casus-beschikbaarheid
// per query-type. De basisfilter (casussenBeschikbaarVoor) eist dat het
// keyVeld niet null of leeg is; sommige queries hebben een extra
// `filter(rec, data)`-callback voor situationele beschikbaarheid.
//
//   • QBR-0002: alleen casus met einddatum op het primaire BS-record
//   • QBR-0003: alleen casus zonder einddatum op het primaire BS-record
//   • QLR-0001: alleen casus met een tweede BS met andere `instelling`
//               waarvoor ook een levering bestaat (informatieve
//               bemiddelingspecificatie voor de primaire aanbieder)
const QUERY_FIXTURE = {
  'BR-ZA-QBR0001':  { pad: ['br', 'bemiddelingspecificaties'], keyVeld: 'instelling' },
  'BR-ZA-QBR0002':  { pad: ['br', 'bemiddelingspecificaties'], keyVeld: 'instelling',
                      filter: (rec) => !!(rec && rec.toewijzingEinddatum) },
  'BR-ZA-QBR0003':  { pad: ['br', 'bemiddelingspecificaties'], keyVeld: 'instelling',
                      filter: (rec) => !!rec && rec.toewijzingEinddatum == null },
  // ITEM-0191 (C7/C9): gecombineerde presentatie-sleutel. Union van
  // QBR-0002 en QBR-0003: alle casussen met een BS-record. De runtime
  // (effectieveQueryKey) kiest datagestuurd 0002 of 0003.
  'BR-ZA-QBR0002_0003': { pad: ['br', 'bemiddelingspecificaties'], keyVeld: 'instelling' },
  'BR-ZA-QBR0009r': { pad: ['br', 'regiehouders'],             keyVeld: 'regiehouderID' },
  'IR-ZA-QIR0002':  { pad: ['ir', 'records'],                  keyVeld: 'wlzindicatieID' },
  'LR-ZA-QLR0001':  { pad: ['br', 'bemiddelingspecificaties'], keyVeld: 'instelling',
                      filter: (rec, data) => {
                        // Multi-aanbieder-casus met een tweede BS-record dat
                        // een andere `instelling` heeft (de informatieve
                        // bemiddelingspecificatie) én waarvoor het LR een
                        // levering registreert. Zonder LR-levering zou de
                        // QLR-0001-query een lege lijst opleveren.
                        if (!rec || !data || !data.br || !data.lr) return false;
                        const bsAll = Array.isArray(data.br.bemiddelingspecificaties)
                          ? data.br.bemiddelingspecificaties.filter((b) => b.casus === rec.casus)
                          : [];
                        if (bsAll.length < 2) return false;
                        const primair = bsAll[0];
                        const informatief = bsAll.find((b) => b.instelling && b.instelling !== primair.instelling);
                        if (!informatief) return false;
                        const leveringen = Array.isArray(data.lr.leveringen) ? data.lr.leveringen : [];
                        return leveringen.some((l) => l && l.bemiddelingspecificatieID === informatief.bemiddelingspecificatieID);
                      } },
  'LR-ZA-QLR0002':  { pad: ['lr', 'verzoekAanbieders'],        keyVeld: 'verzoekAanbiederID' },
};

// ── ITEM-0151 , Default-combinatie bij initialisatie ───────────────
const DEFAULT_CASUS = '01A';
const DEFAULT_QUERY = 'BR-ZA-QBR0001';

// ── Recept-selector ─────────────────────────────────────────────────
// Bepaalt het token-recept voor een gekozen entry (curated of "eigen").
// De statische pepRecept in CURATED_QUERIES is de fallback voor casus
// 01A. Voor andere casussen bouwt pepReceptVoorCasus() een casus-
// specifiek recept (juiste UZOVI + AGB) uit de fixture-data.
function receptVoor(queryKeuze, register) {
  if (queryKeuze === 'eigen') return EIGEN_QUERY_RECEPT[register] || null;
  // ITEM-0191 , presentatie-sleutel valt terug op de eerste effectieve
  // CURATED_QUERIES-entry (voor de gecombineerde 0002/0003 is dat QBR-0002;
  // pepReceptVoorCasus met data levert het juiste, casus-specifieke recept).
  if (queryKeuze === 'BR-ZA-QBR0002_0003') return CURATED_QUERIES['BR-ZA-QBR0002'].pepRecept;
  const entry = CURATED_QUERIES[queryKeuze];
  return entry ? entry.pepRecept : null;
}

// Token-TTL voor de lean-Playground. De dev-stack geeft standaard maar 5 s
// geldigheid (auth-server TOKEN_TTL_SECONDS=5, bewust kort voor
// inspector-zichtbaarheid). Zonder een ruime expires_in verloopt het token
// vrijwel meteen en weigert de PEP met HTTP 401 ("JWT ongeldig of ontbreekt").
// Daarom vraagt de Playground per uitvoering een vers token met de maximale
// TTL (3600 s conform RFC0014 §4.1).
const TOKEN_TTL = 3600;

// Bouwt de body voor POST /api/token/genereer: het recept plus de ruime TTL
// plus useEcht:true. De vlag zorgt dat server.js een audience die naar de
// sandbox-mock wijst vervangt door het echte register (naarEchteAudience in
// token-helper.js). De PEP-modus van de Playground raadpleegt daarmee de
// echte registers IR/BR/LR, gevuld met dezelfde casuïstiek (Testdata laden).
// Is een AGB door een leverancier met een eigen LR aangesloten, dan blijft
// die audience staan. De Direct-modus vraagt geen token op.
function tokenRequestBody(recept) {
  return { ...recept, expires_in: TOKEN_TTL, useEcht: true };
}

// ── Register-filter voor query-dropdown (retained voor tests) ──────
function entriesVoorRegister(register) {
  return Object.entries(CURATED_QUERIES)
    .filter(([, v]) => v.register === register)
    .map(([k, v]) => ({ key: k, label: v.label }));
}

// ── curl-generator ──────────────────────────────────────────────────
function bouwCurl({ endpoint, headers, body }) {
  const regels = [`curl -X POST ${endpoint} \\`];
  for (const [naam, waarde] of Object.entries(headers)) {
    regels.push(`  -H "${naam}: ${waarde}" \\`);
  }
  const geescaped = JSON.stringify(body).replace(/'/g, `'"'"'`);
  regels.push(`  -d '${geescaped}'`);
  return regels.join('\n');
}

// ── HTTP-request-representatie ──────────────────────────────────────
function bouwHttpRequest({ modus, register, query, variables, tokenMasker }) {
  const parsedVars = veiligParseVars(variables);
  const body = { query, variables: parsedVars || {} };

  if (modus === 'mock') {
    return {
      endpoint: MOCK_ENDPOINT(register),
      headers: { 'Content-Type': 'application/json' },
      body,
    };
  }
  return {
    endpoint: PEP_ENDPOINT(register),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenMasker}`,
    },
    body,
  };
}

// Probeert JSON te parsen; retourneert null als het niet lukt.
function veiligParseVars(tekst) {
  if (!tekst || !tekst.trim()) return {};
  try {
    return JSON.parse(tekst);
  } catch {
    return null;
  }
}

// ITEM-0150 fase B AC-14 , minimaal telemetrie-slot voor het startscherm.
const LS_PLAYGROUND_EERSTE_QUERY = 'lean-playground-eerste-query';
function markeerEersteQueryGedaan() {
  try {
    if (typeof localStorage === 'undefined') return false;
    if (localStorage.getItem(LS_PLAYGROUND_EERSTE_QUERY)) return false;
    localStorage.setItem(LS_PLAYGROUND_EERSTE_QUERY, '1');
    return true;
  } catch {
    return false;
  }
}

// ═══════════════════════════════════════════════════════════════════
// ITEM-0151 , Pure functies (exporteerbaar; testbaar zonder DOM)
// ═══════════════════════════════════════════════════════════════════

// ── casuscodeUitUrl(searchString) → string|null ─────────────────────
// Extraheert de waarde van de `casus`-parameter uit een URL-query-
// string. Retourneert null wanneer er geen `casus`-parameter is of
// wanneer die leeg is. Voert GEEN validatie uit tegen de casus-set;
// dat is de verantwoordelijkheid van de aanroeper (die de fallback
// naar DEFAULT_CASUS uitvoert). Search-string mag optioneel het
// leidende '?' bevatten.
function casuscodeUitUrl(searchString) {
  if (typeof searchString !== 'string' || searchString.length === 0) return null;
  const s = searchString.startsWith('?') ? searchString.slice(1) : searchString;
  const usp = new URLSearchParams(s);
  const v = usp.get('casus');
  return v && v.length > 0 ? v : null;
}

// ── casussenBeschikbaarVoor(queryKey, data) → array<string> ────────
// Bepaalt de casussen waarvoor de gekozen query minstens één bruikbaar
// record heeft in de fixture-data (AC10 / AC14). Bruikbaar = het spec-
// verifieerde key-veld (bijv. instelling, wlzindicatieID) is niet null
// en niet leeg, EN , indien de query een aanvullende `filter`-callback
// meekrijgt , die callback true retourneert voor het EERSTE record per
// casus. Retourneert unieke casus-codes in fixture-volgorde. Bij
// onbekende queryKey → lege array.
function casussenBeschikbaarVoor(queryKey, data) {
  const spec = QUERY_FIXTURE[queryKey];
  if (!spec || !data) return [];
  const collectie = spec.pad.reduce((acc, p) => (acc && acc[p]) || null, data);
  if (!Array.isArray(collectie)) return [];
  const gezien = new Set();
  const uit = [];
  for (const rec of collectie) {
    if (!rec || !rec.casus) continue;
    const v = rec[spec.keyVeld];
    if (v == null || v === '') continue;
    if (gezien.has(rec.casus)) continue;
    if (typeof spec.filter === 'function' && !spec.filter(rec, data)) {
      // We markeren de casus wel als gezien: de fixture-conventie is
      // "eerste record voor de casus is bepalend". Zonder deze markering
      // zou een tweede record met andere filter-uitkomst de casus alsnog
      // toevoegen, wat de datagestuurde selectie zou breken.
      gezien.add(rec.casus);
      continue;
    }
    gezien.add(rec.casus);
    uit.push(rec.casus);
  }
  return uit;
}

// ── effectieveQueryKey(presentatieKey, casuscode, data) → string ───
// ITEM-0191 (C9) , mapping van presentatie-sleutel naar effectieve
// CURATED_QUERIES-sleutel. Voor 'BR-ZA-QBR0002_0003' kiest de functie
// datagestuurd: casus mét toewijzingEinddatum op het primaire BS-record
// → QBR-0002, anders → QBR-0003. Voor alle andere sleutels retourneert
// de functie de sleutel zelf (identiteit). Ongebonden aan de UI zodat
// de test datagestuurd verificeerbaar is (C9/C10).
function effectieveQueryKey(presentatieKey, casuscode, data) {
  if (presentatieKey !== 'BR-ZA-QBR0002_0003') return presentatieKey;
  if (data && casussenBeschikbaarVoor('BR-ZA-QBR0002', data).includes(casuscode)) {
    return 'BR-ZA-QBR0002';
  }
  return 'BR-ZA-QBR0003';
}

// ── kiesQueryVoorCasus(casuscode, huidigeQuery, data) → string ─────
// Bepaalt welke query bij een gegeven casus geselecteerd moet worden.
// Wanneer de huidige query beschikbaar is voor de casus, blijft die
// staan. Anders wordt de eerste beschikbare query gekozen in de
// vaste kiezer-volgorde (AC-A9). Als geen enkele query beschikbaar is
// voor deze casus (onmogelijk in de huidige fixture-set, maar defensief),
// retourneert de functie de default-query.
function kiesQueryVoorCasus(casuscode, huidigeQuery, data) {
  const past = (q) => casussenBeschikbaarVoor(q, data).includes(casuscode);
  if (huidigeQuery && past(huidigeQuery)) return huidigeQuery;
  for (const q of QUERY_VOLGORDE) if (past(q)) return q;
  return DEFAULT_QUERY;
}

// ── primairRecordVoor(casuscode, queryKey, data) → object|null ─────
// Retourneert het primaire fixture-record voor deze casus + query.
// "Primair" = het EERSTE record met deze casus-code in de fixture-
// collectie (dat is per conventie seq 1). Retourneert null als er
// geen record is (dan is de casus niet beschikbaar voor deze query
// en zou de casussenBeschikbaarVoor-filter dit al hebben uitgesloten).
function primairRecordVoor(casuscode, queryKey, data) {
  // ITEM-0191 , presentatie-sleutel → effectieve CURATED_QUERIES-sleutel.
  const eff = effectieveQueryKey(queryKey, casuscode, data);
  const spec = QUERY_FIXTURE[eff];
  if (!spec || !data) return null;
  const collectie = spec.pad.reduce((acc, p) => (acc && acc[p]) || null, data);
  if (!Array.isArray(collectie)) return null;
  return collectie.find((r) => r && r.casus === casuscode) || null;
}

// ── variabelenVoorCasus(casuscode, queryKey, data) → object ────────
// Bouwt de variables-map voor een casus + query. Datagestuurd uit het
// primaire record; als een variabele niet uit de fixture is af te leiden
// (mag niet gebeuren voor bruikbare casussen), valt de code terug op de
// statische CURATED_QUERIES.variables-defaults. Retourneert een NIEUW
// object; muteert niets. (AC-A4)
function variabelenVoorCasus(casuscode, queryKey, data) {
  // ITEM-0191 , presentatie-sleutel → effectieve CURATED_QUERIES-sleutel.
  const eff = effectieveQueryKey(queryKey, casuscode, data);
  const entry = CURATED_QUERIES[eff];
  if (!entry) return {};
  const rec = primairRecordVoor(casuscode, eff, data);
  // Fallback: als er geen primair record is retourneren we de defaults
  // uit CURATED_QUERIES (die zijn de 01A-waarden). De aanroeper moet
  // via casussenBeschikbaarVoor voorkomen dat dit pad überhaupt wordt
  // geraakt.
  if (!rec) return { ...entry.variables };

  const uit = {};
  switch (eff) {
    case 'BR-ZA-QBR0001':
      uit.bemiddelingspecificatieID = rec.bemiddelingspecificatieID;
      uit.instelling = rec.instelling;
      break;
    case 'BR-ZA-QBR0002': {
      // QBR-0002-ZA , spec-verplichte variabelen (incl. datum + moment).
      // dagVaststellingMoment = eerste 10 tekens van `vaststellingMoment`
      // (ISO DateTime → ISO Date, AC4c).
      const vm = rec.vaststellingMoment || '';
      uit.bemiddelingspecificatieID = rec.bemiddelingspecificatieID;
      uit.instelling = rec.instelling;
      uit.toewijzingIngangsdatum = rec.toewijzingIngangsdatum;
      uit.vaststellingMoment = vm;
      uit.dagVaststellingMoment = String(vm).slice(0, 10);
      uit.toewijzingEinddatum = rec.toewijzingEinddatum;
      break;
    }
    case 'BR-ZA-QBR0003': {
      const vm = rec.vaststellingMoment || '';
      uit.bemiddelingspecificatieID = rec.bemiddelingspecificatieID;
      uit.instelling = rec.instelling;
      uit.toewijzingIngangsdatum = rec.toewijzingIngangsdatum;
      uit.vaststellingMoment = vm;
      uit.dagVaststellingMoment = String(vm).slice(0, 10);
      break;
    }
    case 'BR-ZA-QBR0009r':
      uit.regiehouderID = rec.regiehouderID;
      uit.instelling = rec.instelling;
      break;
    case 'IR-ZA-QIR0002':
      uit.wlzIndicatieID = rec.wlzindicatieID;
      break;
    case 'LR-ZA-QLR0001': {
      // QLR-0001-ZA , cross-BS-lookup: raadpleeg de levering van de
      // INFORMATIEVE aanbieder (tweede BS-record met andere `instelling`).
      // De query variabele heet `bemiddelingspecificatieIDInformatief`.
      const bsList = (data && data.br && Array.isArray(data.br.bemiddelingspecificaties))
        ? data.br.bemiddelingspecificaties.filter((b) => b && b.casus === casuscode)
        : [];
      const primair = bsList[0];
      const informatief = primair
        ? bsList.find((b) => b.instelling && b.instelling !== primair.instelling)
        : null;
      uit.bemiddelingspecificatieIDInformatief = informatief
        ? informatief.bemiddelingspecificatieID
        : entry.variables.bemiddelingspecificatieIDInformatief;
      break;
    }
    case 'LR-ZA-QLR0002':
      uit.verzoekAanbiederID = rec.verzoekAanbiederID;
      uit.aanbieder = rec.aanbieder;
      break;
    default:
      return { ...entry.variables };
  }
  return uit;
}

// ── jouwRolVoor(queryKey, casuscode, data) → {label, tekst} ────────
// Bouwt de "Jouw rol"-regel: voor ZA-queries de aanbieder-naam met AGB
// (afgeleid uit BS.instelling of IR.geindiceerdZorgzwaartepakket[0].
// instellingVoorkeur), voor ZK-queries de UZOVI-concessie met UZOVI-
// code (afgeleid uit registry.regios[UZOVI].concessie). Alles data-
// gestuurd, niet hardcoded. (AC-A5)
function jouwRolVoor(queryKey, casuscode, data) {
  // ITEM-0191 , presentatie-sleutel valt terug op de effectieve entry.
  const eff = effectieveQueryKey(queryKey, casuscode, data);
  const actor = QUERY_ACTOR[eff] || QUERY_ACTOR[queryKey];
  if (!actor || !data) return { label: 'Jouw rol', tekst: '(onbekend)' };

  if (actor.rol === 'ZA') {
    // AGB uit het primaire record. Voor BR: instelling. Voor IR is er
    // geen instelling op het record; we pakken instellingVoorkeur uit
    // geindiceerdZorgzwaartepakket[0] (dezelfde AGB die de casus voert).
    let agb = null;
    const rec = primairRecordVoor(casuscode, eff, data);
    if (rec) {
      if (rec.instelling) agb = rec.instelling;
      else if (Array.isArray(rec.geindiceerdZorgzwaartepakket)
               && rec.geindiceerdZorgzwaartepakket[0]) {
        agb = rec.geindiceerdZorgzwaartepakket[0].instellingVoorkeur;
      }
    }
    // Fallback: casuistiek.aanbieders[0] → aanbiederNaam via registry.
    if (!agb && Array.isArray(data.registry && data.registry.casuistiek)) {
      const c = data.registry.casuistiek.find((x) => x.code === casuscode);
      if (c && Array.isArray(c.aanbieders) && c.aanbieders[0]
          && Array.isArray(data.registry.aanbieders)) {
        const naam = c.aanbieders[0];
        const a = data.registry.aanbieders.find((x) => x.naam === naam);
        if (a) agb = a.agb;
      }
    }
    let naam = null;
    if (agb && data.registry && Array.isArray(data.registry.aanbieders)) {
      const a = data.registry.aanbieders.find((x) => x.agb === agb);
      if (a) naam = a.naam;
    }
    if (!naam || !agb) return { label: 'Jouw rol', tekst: '(onbekend)' };
    return { label: 'Jouw rol', tekst: `Zorgaanbieder ${naam} (AGB ${agb})` };
  }

  // ZK: UZOVI uit het spec-veld op het primaire record.
  let uzovi = null;
  const rec = primairRecordVoor(casuscode, eff, data);
  if (rec && actor.zkVeld && rec[actor.zkVeld]) uzovi = rec[actor.zkVeld];
  // Fallback: cliënt-UZOVI.
  if (!uzovi && data.registry) {
    const clientNr = data.registry.casusClient && data.registry.casusClient[casuscode];
    if (clientNr != null && Array.isArray(data.registry.clienten)) {
      const c = data.registry.clienten.find((x) => x.nr === clientNr);
      if (c) uzovi = c.uzovi;
    }
  }
  let concessie = null;
  if (uzovi && data.registry && data.registry.regios && data.registry.regios[uzovi]) {
    concessie = data.registry.regios[uzovi].concessie;
  }
  const naam = concessie ? `${concessie} zorgkantoor` : 'Zorgkantoor';
  if (!uzovi) return { label: 'Jouw rol', tekst: '(onbekend)' };
  return { label: 'Jouw rol', tekst: `${naam} (UZOVI ${uzovi})` };
}

// ── herkomstVoor(veldnaam, casuscode, queryKey, data) → {tekst, link} ─
// Bouwt de herkomst-tekst voor één variabele-veld. Twee typen conform
// mockup 2 en AC-A6:
//   • Record-ID: beschrijvende tekst + link { label: 'zie casus →',
//     hash: '#voorbeelddata' } naar de Casuïstiek & testdata-pagina.
//   • Rol-variabele: alléén tekst, GEEN link.
// De aanroeper rendert het rendering-verschil (link of niet).
function herkomstVoor(veldnaam, casuscode, queryKey, data) {
  const isRecordId = (
    veldnaam === 'bemiddelingspecificatieID'
    || veldnaam === 'wlzIndicatieID'
    || veldnaam === 'leveringperiodeID'
  );

  if (!isRecordId) {
    // Rol-variabele: instelling / uitvoerendZorgkantoor / initieelVerantwoordelijkZorgkantoor.
    const rol = jouwRolVoor(queryKey, casuscode, data);
    // Toon aanbieder-naam of concessie-naam kort, zonder AGB/UZOVI in
    // de herkomst-tekst (dat staat al in de waarde-kolom).
    let kort = '';
    if (veldnaam === 'instelling') {
      const stukjes = rol.tekst.replace('Zorgaanbieder ', '').split(' (AGB');
      kort = stukjes[0];
      return { tekst: `${kort} , de rol die jij in deze casus speelt` };
    }
    if (veldnaam === 'uitvoerendZorgkantoor' || veldnaam === 'initieelVerantwoordelijkZorgkantoor') {
      const stukjes = rol.tekst.split(' (UZOVI');
      kort = stukjes[0];
      return { tekst: `${kort} , de rol die jij in deze casus speelt` };
    }
    return { tekst: `${rol.tekst} , de rol die jij in deze casus speelt` };
  }

  // Record-ID: beschrijvende tekst per veld + link.
  const beschrijving = {
    bemiddelingspecificatieID: `de toewijzing van casus ${casuscode}`,
    wlzIndicatieID:            `de Wlz-indicatie van casus ${casuscode}`,
    leveringperiodeID:         `de leveringperiode van casus ${casuscode}`,
  }[veldnaam] || `record uit casus ${casuscode}`;

  return {
    tekst: beschrijving,
    link: { label: 'zie casus →', href: '/pages/voorbeelddata.html', casus: casuscode },
  };
}

// ── verwachtVoor(casuscode, queryKey, data) → string ────────────────
// Datagestuurde "Verwacht"-regel per query-type (AC-B1). Vult velden
// uit het primaire record (leveringsvorm, zzpCode, datums). Bij een
// niet-beschikbare casus is de regel korter maar toch informatief.
function verwachtVoor(casuscode, queryKey, data) {
  // ITEM-0191 , presentatie-sleutel → effectieve CURATED_QUERIES-sleutel.
  const eff = effectieveQueryKey(queryKey, casuscode, data);
  // ITEM-0187 M2: code '9' = 'Verkeerde bed (VKB)' (COD578). De eerdere
  // waarde 'GVT' bestaat niet in COD578. BRG0024 verbiedt bovendien code 9
  // in BR-fixtures, maar als de waarde ooit toch verschijnt moet het label
  // kloppen.
  const LEVERINGSVORM = { '2':'PGB', '4':'Verblijf', '5':'VPT', '7':'MPT', '8':'DTV', '9':'Verkeerde bed (VKB)' };
  const rec = primairRecordVoor(casuscode, eff, data);
  const nlDatum = (iso) => {
    if (!iso || typeof iso !== 'string') return '';
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return iso;
    const M = ['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec'];
    return `${Number(m[3])} ${M[Number(m[2]) - 1]} ${m[1]}`;
  };

  switch (eff) {
    case 'BR-ZA-QBR0001': {
      // QBR-0001-ZA raadpleegt uitsluitend de eigen toewijzing (UCBR-0001);
      // altijd één bemiddelingspecificatie in het resultaat, ongeacht of
      // de casus meerdere BS-records bevat. NIET datagestuurd op anderen.
      if (!rec) return '1 bemiddelingspecificatie (details afhankelijk van casus).';
      const vorm = LEVERINGSVORM[rec.leveringsvorm] || rec.leveringsvorm;
      const zzp = rec.zzpCode;
      const van = nlDatum(rec.toewijzingIngangsdatum);
      const tot = rec.toewijzingEinddatum ? ` – ${nlDatum(rec.toewijzingEinddatum)}` : '';
      return `1 bemiddelingspecificatie: ${vorm}, zorgprofiel ${zzp}, toewijzing ${van}${tot}.`;
    }
    case 'BR-ZA-QBR0002':
    case 'BR-ZA-QBR0003': {
      // ITEM-0192 , UCBR-0002_3: naast de eigen toegewezen bemiddelspec
      // haalt QBR-0002/0003 ook de informatieve bemiddelingsspecificatie(s)
      // van andere betrokken aanbieders op (UCBR-0002_3 regels 53/60-61).
      // Datagestuurd: eigen (jouw AGB) + informatieve van andere aanbieder(s).
      const bsList = (data && data.br && Array.isArray(data.br.bemiddelingspecificaties))
        ? data.br.bemiddelingspecificaties.filter((b) => b && b.casus === casuscode)
        : [];
      const primair = bsList[0] || null;
      if (!primair) return '1 bemiddelingspecificatie (details afhankelijk van casus).';
      const vorm = LEVERINGSVORM[primair.leveringsvorm] || primair.leveringsvorm;
      const zzp = primair.zzpCode;
      const van = nlDatum(primair.toewijzingIngangsdatum);
      const tot = primair.toewijzingEinddatum ? ` – ${nlDatum(primair.toewijzingEinddatum)}` : '';
      const anderen = bsList.filter((b) => b.instelling && b.instelling !== primair.instelling);
      if (anderen.length === 0) {
        return `1 bemiddelingspecificatie: ${vorm}, zorgprofiel ${zzp}, toewijzing ${van}${tot}.`;
      }
      const naamVoor = (agb) => {
        if (data && data.registry && Array.isArray(data.registry.aanbieders)) {
          const a = data.registry.aanbieders.find((x) => x.agb === agb);
          if (a && a.naam) return a.naam;
        }
        return null;
      };
      const beschrijfAnder = (b) => {
        const nm = naamVoor(b.instelling);
        return nm ? `${nm}, AGB ${b.instelling}` : `AGB ${b.instelling}`;
      };
      const totaal = 1 + anderen.length;
      const eigen  = `je eigen (${vorm}, zorgprofiel ${zzp}, toewijzing ${van}${tot})`;
      if (anderen.length === 1) {
        return `${totaal} bemiddelingspecificaties: ${eigen} plus informatieve van een andere aanbieder (${beschrijfAnder(anderen[0])}).`;
      }
      const items = anderen.map(beschrijfAnder).join('; ');
      return `${totaal} bemiddelingspecificaties: ${eigen} plus informatieve van ${anderen.length} andere aanbieders (${items}).`;
    }
    case 'BR-ZA-QBR0009r': {
      if (!rec) return '1 regiehouder (details afhankelijk van casus).';
      const REGIEROL = { '1': 'coördinator zorg thuis', '2': 'dossierhouder' };
      const rol = REGIEROL[rec.regierol] || (rec.regierol ? `regierol ${rec.regierol}` : 'regierol');
      const van = nlDatum(rec.ingangsdatum);
      const tot = rec.einddatum ? ` – ${nlDatum(rec.einddatum)}` : '';
      return `1 regiehouder (${rol}) voor AGB ${rec.instelling}, geldig vanaf ${van}${tot}.`;
    }
    case 'IR-ZA-QIR0002': {
      if (!rec) return '1 Wlz-indicatie (details afhankelijk van casus).';
      const bsn = rec.bsn;
      const zzp = Array.isArray(rec.geindiceerdZorgzwaartepakket) && rec.geindiceerdZorgzwaartepakket[0]
        ? rec.geindiceerdZorgzwaartepakket[0].zzpCode
        : '?';
      const van = nlDatum(rec.ingangsdatum);
      return `1 Wlz-indicatie voor BSN ${bsn}: zorgprofiel ${zzp}, ingangsdatum ${van}.`;
    }
    case 'LR-ZA-QLR0001': {
      // Levering bij de INFORMATIEVE aanbieder (tweede BS met andere
      // instelling). Datagestuurd: noem de aanbiedernaam wanneer die uit
      // registry af te leiden is.
      const bsList = (data && data.br && Array.isArray(data.br.bemiddelingspecificaties))
        ? data.br.bemiddelingspecificaties.filter((b) => b && b.casus === casuscode)
        : [];
      const primair = bsList[0];
      const informatief = primair
        ? bsList.find((b) => b.instelling && b.instelling !== primair.instelling)
        : null;
      if (!informatief) return '1 levering bij de andere aanbieder (details afhankelijk van casus).';
      let naam = null;
      if (data && data.registry && Array.isArray(data.registry.aanbieders)) {
        const a = data.registry.aanbieders.find((x) => x.agb === informatief.instelling);
        if (a) naam = a.naam;
      }
      const nm = naam ? `${naam} (AGB ${informatief.instelling})` : `AGB ${informatief.instelling}`;
      return `1 levering bij ${nm}.`;
    }
    case 'LR-ZA-QLR0002': {
      if (!rec) return '1 verzoek (details afhankelijk van casus).';
      let naam = null;
      if (data && data.registry && Array.isArray(data.registry.aanbieders)) {
        const a = data.registry.aanbieders.find((x) => x.agb === rec.aanbieder);
        if (a) naam = a.naam;
      }
      const nm = naam ? `${naam} (AGB ${rec.aanbieder})` : `AGB ${rec.aanbieder}`;
      const van = nlDatum(rec.toewijzingIngangsdatum);
      return `1 verzoek voor ${nm}, ingangsdatum ${van}.`;
    }
    default:
      return '';
  }
}

// ── pepReceptVoorCasus(queryKey, casuscode, data) → recept|null ────
// Bouwt een casus-specifiek PEP-recept (juiste UZOVI + AGB) voor het
// token. Voor casus 01A is het resultaat gelijk aan de statische
// pepRecept uit CURATED_QUERIES; voor andere casussen (bijv. 03A met
// Berkenbos 09090004) wisselt de afzender-/doel-ID mee.
function pepReceptVoorCasus(queryKey, casuscode, data) {
  // ITEM-0191 , presentatie-sleutel → effectieve CURATED_QUERIES-sleutel.
  const eff = effectieveQueryKey(queryKey, casuscode, data);
  const entry = CURATED_QUERIES[eff];
  if (!entry) return null;
  const actor = QUERY_ACTOR[eff] || QUERY_ACTOR[queryKey];
  const rec = primairRecordVoor(casuscode, eff, data);
  if (!actor || !rec) return { ...entry.pepRecept };

  const rol = jouwRolVoor(eff, casuscode, data);
  const agbMatch = rol.tekst.match(/AGB (\d+)/);
  const uzMatch  = rol.tekst.match(/UZOVI (\d+)/);
  const agb   = agbMatch ? agbMatch[1] : null;
  const uzovi = uzMatch ? uzMatch[1] : null;

  // Register-specifiek , dezelfde vorm als CURATED_QUERIES.pepRecept.
  switch (eff) {
    case 'BR-ZA-QBR0001':
    case 'BR-ZA-QBR0002':
    case 'BR-ZA-QBR0003':
      // Zorgaanbieder raadpleegt eigen toewijzing bij het uitvoerend ZK.
      return {
        doelOrganisatieId: rec.uitvoerendZorgkantoor || entry.pepRecept.doelOrganisatieId,
        functionaliteit:   'REGISTER',
        afzenderOrganisatieId: agb || entry.pepRecept.afzenderOrganisatieId,
      };
    case 'BR-ZA-QBR0009r': {
      // Zorgaanbieder (regiehouder) raadpleegt eigen regierol. Doel =
      // uitvoerendZorgkantoor van de primaire BS voor deze casus (BS-lookup),
      // afzender = AGB van de regiehouder (rec.instelling).
      const bsList = (data && data.br && Array.isArray(data.br.bemiddelingspecificaties))
        ? data.br.bemiddelingspecificaties.filter((b) => b && b.casus === casuscode) : [];
      const bs = bsList[0] || null;
      return {
        doelOrganisatieId: (bs && bs.uitvoerendZorgkantoor) || entry.pepRecept.doelOrganisatieId,
        functionaliteit:   'REGISTER',
        afzenderOrganisatieId: rec.instelling || entry.pepRecept.afzenderOrganisatieId,
      };
    }
    case 'IR-ZA-QIR0002':
      // Zorgaanbieder raadpleegt indicatie bij CIZ.
      return {
        doelOrganisatieId: 'CIZ',
        functionaliteit:   'REGISTER',
        afzenderOrganisatieId: agb || entry.pepRecept.afzenderOrganisatieId,
      };
    case 'LR-ZA-QLR0001': {
      // Primaire aanbieder raadpleegt de levering van de INFORMATIEVE
      // aanbieder. Afzender = primaire BS.instelling, doel = tweede BS
      // met andere `instelling` (informatieve bemiddelingspecificatie).
      const bsList = (data && data.br && Array.isArray(data.br.bemiddelingspecificaties))
        ? data.br.bemiddelingspecificaties.filter((b) => b && b.casus === casuscode) : [];
      const primair = bsList[0] || null;
      const informatief = primair
        ? bsList.find((b) => b.instelling && b.instelling !== primair.instelling)
        : null;
      return {
        doelOrganisatieId: (informatief && informatief.instelling) || entry.pepRecept.doelOrganisatieId,
        functionaliteit:   'REGISTER',
        afzenderOrganisatieId: (primair && primair.instelling) || entry.pepRecept.afzenderOrganisatieId,
      };
    }
    case 'LR-ZA-QLR0002':
      // Aanbieder raadpleegt eigen ontvangen verzoek in eigen LR.
      // Afzender = doel = aanbieder-AGB uit de VerzoekAanbieder-record.
      return {
        doelOrganisatieId: rec.aanbieder || entry.pepRecept.doelOrganisatieId,
        functionaliteit:   'REGISTER',
        afzenderOrganisatieId: rec.aanbieder || entry.pepRecept.afzenderOrganisatieId,
      };
    default:
      return { ...entry.pepRecept };
  }
}

// ── vulKiezerVolgorde(data) → array<string> ─────────────────────────
// Retourneert de casus-codes in de volgorde waarin de casus-kiezer ze
// toont: alle casussen die voor ten minste één van de 6 queries
// bruikbaar zijn, gesorteerd op de canonieke registry.casus-volgorde.
function alleCasussenVoorKiezer(data) {
  if (!data || !data.registry || !Array.isArray(data.registry.casus)) return [];
  const bruikbaar = new Set();
  for (const q of QUERY_VOLGORDE) {
    for (const c of casussenBeschikbaarVoor(q, data)) bruikbaar.add(c);
  }
  return data.registry.casus.filter((c) => bruikbaar.has(c));
}

// ── casusLabel(code, data) → string ─────────────────────────────────
// Bouwt "De heer J. de Groot , wachten met overbrugging (03A)" uit
// registry.casuistiek + registry.clienten. Deze uitvoer is puur
// tekstueel (voor de kiezer-optie); HTML-escapes doet de caller.
function casusLabel(code, data) {
  if (!code || !data || !data.registry) return code || '';
  const c = Array.isArray(data.registry.casuistiek)
    ? data.registry.casuistiek.find((x) => x.code === code)
    : null;
  const naam = c && c.client && c.client.naam ? c.client.naam : '';
  const titel = c && c.titel ? c.titel : '';
  if (naam && titel) return `${naam} , ${titel} (${code})`;
  if (naam) return `${naam} (${code})`;
  if (titel) return `${titel} (${code})`;
  return code;
}

// ── heeftLeegDataArray(payload) → boolean ──────────────────────────
// ITEM-0188 U4 , retourneert true wanneer de GraphQL-respons een
// `data`-object heeft met minstens één top-level veld dat een lege
// array is. Voorbeelden waarbij true wordt geretourneerd:
//   { data: { bemiddeling: [] } }              -> true (BR-lege-array)
//   { data: { leveringperiode: [], iets: [1] } } -> true (één van de arrays leeg)
// Voorbeelden waarbij false:
//   { data: { bemiddeling: [ {...} ] } }       -> false (gevulde array)
//   { data: { leveringperiode: null } }        -> false (null, geen array)
//   { errors: [ {...} ] }                      -> false (geen data of geen array)
//   { data: null } / null / undefined          -> false
// Bewust ondiep: de spec-conforme GraphQL-response heeft één top-level
// veld per query (bijv. `bemiddelingspecificatie`, `wlzIndicatie`),
// waarvan de leegheid het antwoord op "0 resultaten?" is.
function heeftLeegDataArray(payload) {
  if (!payload || typeof payload !== 'object') return false;
  const data = payload.data;
  if (!data || typeof data !== 'object') return false;
  const waarden = Object.values(data);
  if (waarden.length === 0) return false;
  return waarden.some((v) => Array.isArray(v) && v.length === 0);
}

// ── Custom listbox-dropdown (ITEM-0191 fase B) ─────────────────────
// Volledige a11y: aria-haspopup, aria-expanded, role=listbox/option,
// aria-selected, aria-activedescendant, aria-disabled voor niet-kiesbare
// opties. Toetsenbord: Enter/Space open+kies, ArrowUp/Down navigeer,
// Escape sluit met focus terug naar trigger, Tab sluit en verlaat focus,
// klik-buiten sluit. `kanWisselen(nieuwe)` retourneert false om de
// wissel te weigeren (bijv. de bevestigingsvraag na handmatige bewerking).
function maakLgpDropdown({ trigger, popup, opWissel, kanWisselen }) {
  let opties = [];
  let waarde = null;
  let actiefIdx = -1;
  let geopend = false;
  const idBasis = popup.id || `lgp-popup-${Math.random().toString(36).slice(2, 8)}`;
  if (!popup.id) popup.id = idBasis;
  const labelEl = trigger.querySelector('[data-trigger-label]');

  function rendersLijst() {
    popup.innerHTML = opties.map((o, i) => {
      const id = `${idBasis}-opt-${i}`;
      const dis = o.disabled ? ' aria-disabled="true"' : '';
      const sel = o.waarde === waarde ? ' aria-selected="true"' : ' aria-selected="false"';
      const cls = ['lgp-sel-opt'];
      if (o.disabled) cls.push('is-disabled');
      if (o.waarde === waarde) cls.push('is-geselecteerd');
      const titleAttr = ` title="${escHtml(o.label)}"`;
      return `<li role="option" id="${id}" class="${cls.join(' ')}" data-waarde="${escHtml(o.waarde)}"${dis}${sel}${titleAttr}>${escHtml(o.label)}</li>`;
    }).join('');
  }
  function synchTrigger() {
    const huidige = opties.find((o) => o.waarde === waarde);
    if (labelEl) labelEl.textContent = huidige ? huidige.label : '';
    if (labelEl) labelEl.title = huidige ? huidige.label : '';
  }
  function updateActiveDescendant() {
    const items = popup.querySelectorAll('[role="option"]');
    items.forEach((el, i) => {
      if (i === actiefIdx) {
        el.classList.add('is-actief');
      } else {
        el.classList.remove('is-actief');
      }
    });
    if (actiefIdx >= 0 && items[actiefIdx]) {
      trigger.setAttribute('aria-activedescendant', items[actiefIdx].id);
    } else {
      trigger.removeAttribute('aria-activedescendant');
    }
  }
  function open() {
    if (geopend) return;
    geopend = true;
    popup.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    // Actief = huidige selectie, of eerste niet-disabled.
    actiefIdx = opties.findIndex((o) => o.waarde === waarde && !o.disabled);
    if (actiefIdx < 0) actiefIdx = opties.findIndex((o) => !o.disabled);
    updateActiveDescendant();
  }
  function sluit() {
    if (!geopend) return;
    geopend = false;
    popup.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-activedescendant');
  }
  function beweeg(delta) {
    if (opties.length === 0) return;
    let i = actiefIdx;
    for (let cnt = 0; cnt < opties.length; cnt++) {
      i = (i + delta + opties.length) % opties.length;
      if (!opties[i].disabled) {
        actiefIdx = i;
        updateActiveDescendant();
        return;
      }
    }
  }
  function kies(idx) {
    if (idx < 0 || idx >= opties.length) return;
    const o = opties[idx];
    if (o.disabled) return;
    if (o.waarde === waarde) { sluit(); trigger.focus(); return; }
    // kanWisselen mag `false` retourneren om te weigeren (bevestiging).
    if (kanWisselen && !kanWisselen(o.waarde)) {
      sluit();
      trigger.focus();
      return;
    }
    waarde = o.waarde;
    synchTrigger();
    rendersLijst();
    sluit();
    trigger.focus();
    if (opWissel) opWissel(waarde);
  }

  trigger.addEventListener('click', (e) => {
    e.preventDefault();
    if (geopend) sluit(); else open();
  });
  trigger.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'Enter' || k === ' ' || k === 'Spacebar') {
      e.preventDefault();
      if (!geopend) { open(); return; }
      kies(actiefIdx);
    } else if (k === 'ArrowDown') {
      e.preventDefault();
      if (!geopend) { open(); return; }
      beweeg(1);
    } else if (k === 'ArrowUp') {
      e.preventDefault();
      if (!geopend) { open(); return; }
      beweeg(-1);
    } else if (k === 'Escape') {
      if (geopend) { e.preventDefault(); sluit(); trigger.focus(); }
    } else if (k === 'Tab') {
      // Laat Tab z'n gang gaan; sluit alleen de popup zodat focus
      // netjes uit het dropdown-component verhuist (AC B5 laatste bullet).
      if (geopend) sluit();
    }
  });
  popup.addEventListener('click', (e) => {
    const li = e.target.closest('[role="option"]');
    if (!li) return;
    const idx = Array.from(popup.querySelectorAll('[role="option"]')).indexOf(li);
    kies(idx);
  });
  document.addEventListener('mousedown', (e) => {
    if (!geopend) return;
    if (!trigger.contains(e.target) && !popup.contains(e.target)) sluit();
  });

  // Init: ARIA-basis
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  popup.setAttribute('role', 'listbox');
  popup.hidden = true;

  return {
    getValue: () => waarde,
    // Programmatisch zetten (zonder change-event; gebruikt voor terugdraaien
    // na weigering en voor initialisatie). ITEM-0191 AC B9 vervangt de
    // native $casusKiezer.value = state.vorigeCasus.
    setValue: (v) => { waarde = v; synchTrigger(); rendersLijst(); },
    setOpties: (nieuwe, actueleWaarde) => {
      opties = Array.isArray(nieuwe) ? nieuwe : [];
      if (typeof actueleWaarde !== 'undefined') waarde = actueleWaarde;
      // Reset waarde als hij niet meer in de opties zit én er wel opties
      // zijn , kies dan de eerste niet-disabled optie.
      if (waarde != null && !opties.some((o) => o.waarde === waarde && !o.disabled)) {
        const eerste = opties.find((o) => !o.disabled);
        waarde = eerste ? eerste.waarde : null;
      }
      synchTrigger();
      rendersLijst();
    },
    open, sluit,
    _debug: () => ({ opties: opties.slice(), waarde, actiefIdx, geopend }),
  };
}

// ── Init-functie: aan te roepen door app.js na page-load ────────────
async function init_lean_gql_playground() {
  // ITEM-0191 , DOM-refs voor de nieuwe custom-dropdown-structuur.
  const $casusTrigger = document.getElementById('lgp-casus-trigger');
  const $casusPopup   = document.getElementById('lgp-casus-popup');
  const $vraagTrigger = document.getElementById('lgp-vraag-trigger');
  const $vraagPopup   = document.getElementById('lgp-vraag-popup');
  const $jouwRol      = document.getElementById('lgp-jouw-rol');
  const $verwacht     = document.getElementById('lgp-verwacht');
  const $varsblok     = document.querySelector('[data-lgp-varsblok]');
  const $varsTbody    = document.getElementById('lgp-vars-tbody');
  const $varsCount    = document.querySelector('[data-lgp-vars-count]');
  const $varsPreview  = document.querySelector('[data-lgp-vars-preview]');
  const $varsJsonWrap = document.getElementById('lgp-vars-json-wrap');
  const $varsJsonBtn  = document.getElementById('lgp-vars-json-toggle');
  const $queryTag     = document.getElementById('lgp-query-tag');

  const $modus     = document.getElementById('lgp-modus');
  const $modusUit  = document.getElementById('lgp-modus-uitleg');
  const $query     = document.getElementById('lgp-query');
  const $vars      = document.getElementById('lgp-vars');
  const $uitvoer   = document.getElementById('lgp-uitvoer');
  const $fout      = document.getElementById('lgp-fout');
  const $foutTx    = document.getElementById('lgp-fout-tekst');
  const $reqEnd    = document.getElementById('lgp-req-endpoint');
  const $reqHead   = document.getElementById('lgp-req-headers');
  const $reqBody   = document.getElementById('lgp-req-body');
  const $reqCurl   = document.getElementById('lgp-req-curl');
  const $toonTok   = document.getElementById('lgp-toon-token');
  const $kopieer   = document.getElementById('lgp-kopieer-curl');
  const $resCard   = document.getElementById('lgp-resultaat-card');
  const $resStat   = document.getElementById('lgp-resultaat-status');
  const $res       = document.getElementById('lgp-resultaat');

  if (!$modus || !$casusTrigger || !$vraagTrigger) return;

  let state = {
    modus: 'pep',
    tokenBeschikbaar: false,
    // ITEM-0190 , standaard TONEN. In deze sandbox is het bewust gewenst
    // dat leveranciers het echte bearer-token in de "curl"-weergave zien
    // en kunnen kopiëren. De "Verberg token"-knop blijft beschikbaar en
    // laat de user desgewenst maskeren.
    toonTokenActief: true,
    laatsteToken: null,
    data: null,
    casus: DEFAULT_CASUS,
    query: DEFAULT_QUERY,
    // Bijhouden of de variabelen-textarea handmatig is bewerkt sinds
    // de laatste automatische invulling. Boolean; false = veilig
    // overschrijven bij casus-/query-wissel; true = eerst bevestiging
    // vragen (AC-B3).
    varsHandmatigBewerkt: false,
    varsLaatstGeschreven: '',
    // Bijhouden van vorige selecties zodat we bij "annuleer" de kiezer
    // kunnen terugzetten (AC-B3, tweede zin).
    vorigeCasus: DEFAULT_CASUS,
    vorigeQuery: DEFAULT_QUERY,
  };

  // ── Modus-schakelaar ──────────────────────────────────────────────
  const MODUS_UITLEG = {
    pep:  'Via de PEP (poort 4004) met een JWT naar het echte register; het token wordt automatisch geregeld.',
    mock: 'Rechtstreeks op de voorbeelddata van het developer-portaal; geen token, geen PEP, geen echt register.',
  };
  function zetModus(m) {
    state.modus = m;
    $modus.querySelectorAll('[data-modus]').forEach((b) => {
      b.classList.toggle('actief', b.dataset.modus === m);
    });
    $modusUit.textContent = MODUS_UITLEG[m];
    if (m === 'mock') {
      state.toonTokenActief = false;
      $toonTok.disabled = true;
      $toonTok.textContent = 'Toon token';
    } else {
      // ITEM-0190 , bij (terug)-schakelen naar PEP: default weer TONEN,
      // knoptekst synchroon met de zichtbaarheid zodra een token bekend
      // is (zie ook enable-flow na /api/token/genereer).
      state.toonTokenActief = true;
      $toonTok.disabled = !state.tokenBeschikbaar;
      $toonTok.textContent = state.tokenBeschikbaar ? 'Verberg token' : 'Toon token';
    }
    actualiseerRequestWeergave();
  }
  $modus.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-modus]');
    if (btn) zetModus(btn.dataset.modus);
  });

  // ── Data laden ─────────────────────────────────────────────────────
  try {
    const res = await fetch('/api/voorbeelddata');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.data = await res.json();
  } catch (err) {
    // Zonder data blijft de playground bruikbaar met de statische defaults.
    console.warn('[lean-gql-playground] /api/voorbeelddata niet geladen:', err.message || err);
    state.data = null;
  }

  // ── Deep-link ?casus= verwerken ────────────────────────────────────
  // A9: onbekende/niet-in-data code → default 01A. Geldige code maar
  // niet beschikbaar voor huidige (default) query → we passen de query
  // aan naar de eerste beschikbare in de vaste volgorde.
  const url = typeof location !== 'undefined' ? location.search : '';
  const gevraagd = casuscodeUitUrl(url);
  if (gevraagd && state.data && Array.isArray(state.data.registry.casus)
      && state.data.registry.casus.includes(gevraagd)) {
    state.casus = gevraagd;
    state.query = kiesQueryVoorCasus(gevraagd, state.query, state.data);
  }
  state.vorigeCasus = state.casus;
  state.vorigeQuery = state.query;

  // ── Custom-dropdown-instanties ────────────────────────────────────
  // Beide dropdowns delen dezelfde bevestigings-helper (AC-B3): bij
  // een handmatig bewerkte variabelen-textarea wordt eerst bevestiging
  // gevraagd. Bij weigering wordt de dropdown-waarde teruggezet naar de
  // vorige selectie (setValue) , de equivalent van de vroegere
  // $casusKiezer.value = state.vorigeCasus (AC-B9b).
  const casusDropdown = maakLgpDropdown({
    trigger: $casusTrigger,
    popup: $casusPopup,
    kanWisselen: (nieuw) => {
      if (nieuw === state.casus) return true;
      if (!vraagBevestigingBijBewerking('casus')) {
        casusDropdown.setValue(state.vorigeCasus);
        return false;
      }
      return true;
    },
    opWissel: (nieuw) => {
      state.casus = nieuw;
      state.vorigeCasus = nieuw;
      // Als de huidige query niet meer beschikbaar is voor deze casus,
      // kies de eerste beschikbare in de vaste volgorde.
      if (state.data && state.query !== 'eigen') {
        state.query = kiesQueryVoorCasus(nieuw, state.query, state.data);
        state.vorigeQuery = state.query;
        vulVraagKiezer();
      }
      resetResultaatVoorWissel();
      pasQueryToe(true);
    },
  });

  const vraagDropdown = maakLgpDropdown({
    trigger: $vraagTrigger,
    popup: $vraagPopup,
    kanWisselen: (nieuw) => {
      if (nieuw === state.query) return true;
      if (!vraagBevestigingBijBewerking('vraag')) {
        vraagDropdown.setValue(state.vorigeQuery);
        return false;
      }
      return true;
    },
    opWissel: (nieuw) => {
      state.query = nieuw;
      state.vorigeQuery = nieuw;
      // Herbouw casus-kiezer wanneer de query wijzigt: de beschikbare
      // casussen kunnen anders zijn.
      vulCasusKiezer();
      if (state.data && state.query !== 'eigen'
          && !casussenBeschikbaarVoor(state.query, state.data).includes(state.casus)) {
        const codes = casussenBeschikbaarVoor(state.query, state.data);
        if (codes.length) state.casus = codes[0];
        state.vorigeCasus = state.casus;
        casusDropdown.setValue(state.casus);
      }
      vulVraagKiezer();
      resetResultaatVoorWissel();
      pasQueryToe(true);
    },
  });

  // ── Vraag-kiezer vullen (custom listbox) ──────────────────────────
  // Elke optie heeft een title-attribuut (regressie op ITEM-0188 U6),
  // aria-disabled voor niet-beschikbare vragen (AC-B4). De optie-labels
  // combineren gewone-taal-tekst en tag-code met een puntscheider.
  function vulVraagKiezer() {
    const opts = QUERY_VOLGORDE.map((k) => {
      const l = VRAAG_LABELS[k];
      const beschikbaar = !state.data || casussenBeschikbaarVoor(k, state.data).includes(state.casus);
      const volledig = `${l.tekst} · ${l.tag}`;
      return { waarde: k, label: volledig, disabled: !beschikbaar };
    });
    opts.push({ waarde: 'eigen', label: 'Eigen query (leeg)', disabled: false });
    vraagDropdown.setOpties(opts, state.query);
  }

  // ── Casus-kiezer vullen (custom listbox) ──────────────────────────
  function vulCasusKiezer() {
    if (!state.data) {
      casusDropdown.setOpties(
        [{ waarde: state.casus, label: state.casus, disabled: false }],
        state.casus,
      );
      return;
    }
    const codes = state.query === 'eigen'
      ? alleCasussenVoorKiezer(state.data)
      : casussenBeschikbaarVoor(state.query, state.data);
    const opts = codes.map((c) => ({
      waarde: c,
      label: casusLabel(c, state.data),
      disabled: false,
    }));
    if (!codes.includes(state.casus)) state.casus = codes[0] || DEFAULT_CASUS;
    casusDropdown.setOpties(opts, state.casus);
  }

  // ── Vulling toepassen (query-tekst + vars + jouw-rol + verwacht) ───
  function pasQueryToe(highlightWissel) {
    if (state.query === 'eigen') {
      $query.value = '';
      state.varsLaatstGeschreven = '{}';
      $vars.value = '{}';
      state.varsHandmatigBewerkt = false;
      if ($queryTag) $queryTag.textContent = '';
      renderJouwRolEnVerwacht();
      renderVarsBlok(highlightWissel);
      actualiseerRequestWeergave();
      return;
    }
    // ITEM-0191 (C9) , datagestuurde effectieve query bij gecombineerde
    // presentatie-sleutel. Query-tekst en variabelen komen uit de
    // EFFECTIEVE CURATED_QUERIES-entry (QBR-0002 of QBR-0003).
    const eff = effectieveQueryKey(state.query, state.casus, state.data);
    const entry = CURATED_QUERIES[eff];
    if (!entry) return;
    $query.value = entry.query;
    if ($queryTag) {
      const codeUitLabel = (entry.label || '').split(' , ')[0];
      $queryTag.textContent = codeUitLabel ? `${codeUitLabel} · spec-conform` : '';
    }
    const varsObj = state.data
      ? variabelenVoorCasus(state.casus, state.query, state.data)
      : { ...entry.variables };
    const nieuweTekst = JSON.stringify(varsObj, null, 2);
    $vars.value = nieuweTekst;
    state.varsLaatstGeschreven = nieuweTekst;
    state.varsHandmatigBewerkt = false;
    renderJouwRolEnVerwacht();
    renderVarsBlok(highlightWissel);
    actualiseerRequestWeergave();
  }

  function renderJouwRolEnVerwacht() {
    if (state.query === 'eigen' || !state.data) {
      if ($jouwRol) $jouwRol.textContent = '';
      if ($verwacht) $verwacht.textContent = '';
      return;
    }
    const rol = jouwRolVoor(state.query, state.casus, state.data);
    if ($jouwRol) $jouwRol.textContent = rol.tekst;
    const verw = verwachtVoor(state.casus, state.query, state.data);
    if ($verwacht) $verwacht.textContent = verw;
  }

  // ── Variabelen-blok renderen (tabel + preview) ────────────────────
  // ITEM-0191 fase C , dicht = compacte balk met badge (aantal) + preview
  // (variabele-namen op één regel); open = leesbare tabel Variabele ·
  // Waarde · Herkomst boven de panelen (volledige breedte). code-cellen
  // wrappen alleen bij overflow (overflow-wrap:anywhere), niet per teken.
  function renderVarsBlok(highlightWissel) {
    if (!$varsblok || !$varsTbody) return;
    if (state.query === 'eigen' || !state.data) {
      $varsTbody.innerHTML = '';
      if ($varsCount) $varsCount.textContent = '0';
      if ($varsPreview) $varsPreview.textContent = '';
      return;
    }
    const varsObj = veiligParseVars($vars.value) || {};
    const veldNamen = Object.keys(varsObj);
    // Badge + preview op de gesloten balk.
    if ($varsCount) $varsCount.textContent = String(veldNamen.length);
    if ($varsPreview) $varsPreview.textContent = veldNamen.join(', ');

    // Tabelrijen.
    const rijen = Object.entries(varsObj).map(([veld, waarde]) => {
      const h = herkomstVoor(veld, state.casus, state.query, state.data);
      const link = h.link
        ? ` <a class="lgp-herkomst-link" href="${escHtml(h.link.href)}?casus=${escHtml(h.link.casus)}" data-casus="${escHtml(h.link.casus)}">${escHtml(h.link.label)}</a>`
        : '';
      const highlight = highlightWissel ? ' lgp-vars-rij--wissel' : '';
      return `
        <tr class="lgp-vars-rij${highlight}" data-veld="${escHtml(veld)}">
          <td class="lgp-vars-naam"><code>${escHtml(veld)}</code></td>
          <td class="lgp-vars-waarde"><code>${escHtml(String(waarde))}</code></td>
          <td class="lgp-vars-herkomst">${escHtml(h.tekst)}${link}</td>
        </tr>
      `;
    }).join('');
    $varsTbody.innerHTML = rijen;
    if (highlightWissel) {
      const els = $varsTbody.querySelectorAll('.lgp-vars-rij--wissel');
      setTimeout(() => {
        els.forEach((el) => el.classList.remove('lgp-vars-rij--wissel'));
      }, 600);
    }
    $varsTbody.querySelectorAll('.lgp-herkomst-link').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const c = a.dataset.casus || '';
        if (typeof window.navigeer === 'function') {
          try {
            const qs = c ? `?casus=${encodeURIComponent(c)}` : '';
            history.replaceState(null, '', `${qs}#voorbeelddata`);
          } catch { /* noop */ }
          window.navigeer('voorbeelddata');
        } else {
          location.href = a.getAttribute('href');
        }
      });
    });
  }

  // ── Casus-/vraag-wissel met bevestigingsvraag (AC-B2/B3) ───────────
  function vraagBevestigingBijBewerking(soortWissel) {
    if (!state.varsHandmatigBewerkt) return true;
    const woord = soortWissel === 'casus'
      ? 'de casus'
      : 'de vraag';
    const bericht = `Je hebt variabelen handmatig aangepast. Wissel van ${woord} vervangt je aanpassingen. Doorgaan?`;
    return typeof window.confirm === 'function' ? window.confirm(bericht) : true;
  }

  // ITEM-0188 U3 , resultaat is stale zodra de gebruiker een andere casus of
  // vraag kiest. Verberg de resultaat-card, wis de inhoud en toon de
  // placeholder-hint weer, zodat "HTTP 200" van de vorige selectie niet
  // misleidend blijft staan.
  function resetResultaatVoorWissel() {
    if ($resCard) $resCard.style.display = 'none';
    if ($res) $res.textContent = '';
    if ($resStat) $resStat.textContent = '';
    togglePlaceholder(true);
  }

  // ── Variabelen: JSON-toggle affordance (C5) ───────────────────────
  if ($varsJsonBtn && $varsJsonWrap) {
    $varsJsonBtn.addEventListener('click', (e) => {
      // Verhinder dat de klik op de linkish-knop het <details>-toggle
      // triggert (summary bevat de knop).
      e.preventDefault();
      e.stopPropagation();
      const nuVerborgen = $varsJsonWrap.hasAttribute('hidden');
      if (nuVerborgen) {
        $varsJsonWrap.removeAttribute('hidden');
        $varsJsonBtn.textContent = 'verberg JSON';
        // Zorg dat de <details> open is bij tonen van de JSON-editor.
        if ($varsblok && !$varsblok.hasAttribute('open')) {
          $varsblok.setAttribute('open', '');
        }
      } else {
        $varsJsonWrap.setAttribute('hidden', '');
        $varsJsonBtn.textContent = 'als JSON bewerken';
      }
    });
  }

  $query.addEventListener('input', actualiseerRequestWeergave);
  $vars.addEventListener('input', () => {
    if ($vars.value !== state.varsLaatstGeschreven) {
      state.varsHandmatigBewerkt = true;
    }
    actualiseerRequestWeergave();
  });

  // ── "Toon request" , real-time synchronisatie ─────────────────────
  function actualiseerRequestWeergave() {
    const tokenMasker = state.toonTokenActief && state.laatsteToken
      ? state.laatsteToken
      : '••••••••';

    const register = registerVoor(state.query);
    const req = bouwHttpRequest({
      modus: state.modus,
      register,
      query: $query.value,
      variables: $vars.value,
      tokenMasker,
    });

    $reqEnd.textContent  = req.endpoint;
    $reqHead.textContent = Object.entries(req.headers)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n');
    $reqBody.textContent = JSON.stringify(req.body, null, 2);
    $reqCurl.textContent = bouwCurl(req);
  }

  function registerVoor(queryKey) {
    if (queryKey === 'eigen') return 'br'; // fallback
    // ITEM-0191 , gecombineerde presentatie-sleutel valt altijd op 'br'
    // (beide effectieve entries QBR-0002 en QBR-0003 zijn BR-queries).
    if (queryKey === 'BR-ZA-QBR0002_0003') return 'br';
    const entry = CURATED_QUERIES[queryKey];
    return entry ? entry.register : 'br';
  }

  // ── "Toon token"-toggle ────────────────────────────────────────────
  $toonTok.addEventListener('click', () => {
    state.toonTokenActief = !state.toonTokenActief;
    $toonTok.textContent = state.toonTokenActief ? 'Verberg token' : 'Toon token';
    actualiseerRequestWeergave();
  });

  // ── Kopieer curl ─────────────────────────────────────────────────
  $kopieer.addEventListener('click', () => {
    if (typeof window.kopieer === 'function') {
      window.kopieer($reqCurl.textContent, $kopieer);
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText($reqCurl.textContent);
    }
  });

  // ── Foutweergave-helper ───────────────────────────────────────────
  // ITEM-0161 fase B , placeholder-hint verbergen/tonen synchroon met
  // de resultaat-card. Zodra er een resultaat is (of een fout), zetten
  // we de placeholder uit; bij "geen resultaat" laten we hem staan.
  function togglePlaceholder(zichtbaar) {
    const ph = document.querySelector('[data-lgp-resultaat-placeholder]');
    if (ph) ph.style.display = zichtbaar ? '' : 'none';
  }
  function toonFout(msg) {
    $foutTx.textContent = msg;
    $fout.style.display = '';
    $resCard.style.display = 'none';
    togglePlaceholder(true);
  }
  function verbergFout() {
    $fout.style.display = 'none';
  }

  // ── Uitvoeren-knop ────────────────────────────────────────────────
  $uitvoer.addEventListener('click', async () => {
    verbergFout();
    $resCard.style.display = 'none';
    $uitvoer.disabled = true;
    const oudLabel = $uitvoer.textContent;
    $uitvoer.textContent = 'Bezig…';

    try {
      const register = registerVoor(state.query);
      const query    = $query.value;
      const varsRaw  = $vars.value;
      const parsed   = veiligParseVars(varsRaw);
      if (parsed === null) {
        toonFout('Variabelen bevatten ongeldige JSON. Corrigeer en probeer opnieuw.');
        return;
      }

      // ITEM-0188 U5 , "Eigen query (leeg)" met een leeg (of enkel witruimte
      // bevattend) query-veld stuurt geen HTTP-verzoek maar toont een
      // duidelijke hint. Dit voorkomt een rauwe HTTP 400 en helpt de
      // gebruiker verder. Een niet-lege eigen query blijft ongewijzigd
      // werken (regressie-eis, AC8).
      if (state.query === 'eigen' && (!query || !query.trim())) {
        toonFout('Deze vraag is leeg. Typ eerst een GraphQL-query in het query-veld en druk daarna op Uitvoeren.');
        return;
      }

      const modus = state.modus;
      let respons;

      if (modus === 'mock') {
        respons = await fetch(`/mock/${register}/graphql`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query, variables: parsed }),
        });
      } else {
        // Casus-specifiek recept i.p.v. de statische CURATED_QUERIES.pepRecept.
        const recept = state.query === 'eigen'
          ? EIGEN_QUERY_RECEPT[register]
          : (state.data ? pepReceptVoorCasus(state.query, state.casus, state.data)
                        : receptVoor(state.query, register));
        if (!recept) {
          toonFout(`Geen token-recept beschikbaar voor deze combinatie (register=${register}, keuze=${state.query}).`);
          return;
        }
        // Eén trace-ID voor token + query: de Live Inspector toont dan de hele
        // raadpleging (adresboek → token → PEP) als één flow (RFC0022a X-B3).
        // De server start de trace met de OpenTelemetry SDK en geeft hem terug
        // in X-B3-TraceId; die sturen we mee met de query.
        const tr = await fetch('/api/token/genereer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(tokenRequestBody(recept)),
        });
        const traceId = tr.headers.get('X-B3-TraceId');
        const traceHeaders = traceId ? { 'x-b3-traceid': traceId } : {};
        const tj = await tr.json();
        if (!tr.ok || tj.error) {
          toonFout(`Token ophalen mislukt: ${tj.error || tj.detail || 'HTTP ' + tr.status}`);
          return;
        }
        const token = tj.access_token || tj.token || tj.nidToken;
        if (!token) {
          toonFout('Auth-server gaf geen token terug.');
          return;
        }
        if (typeof App !== 'undefined') App.activeToken = token;

        state.laatsteToken = token;
        state.tokenBeschikbaar = true;
        $toonTok.disabled = false;
        // ITEM-0190 , token is standaard zichtbaar (toonTokenActief=true);
        // synchroniseer de knoptekst met de actieve staat zodat "Verberg
        // token" wordt getoond zodra het echte token in de curl staat.
        $toonTok.textContent = state.toonTokenActief ? 'Verberg token' : 'Toon token';
        actualiseerRequestWeergave();

        respons = await fetch('/api/gql/uitvoer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...traceHeaders },
          body: JSON.stringify({ token, register, query, variables: parsed }),
        });
      }

      const status = respons.status;
      const data = await respons.json().catch(() => ({}));

      // ITEM-0188 U4 , expliciete 0-resultaten-indicatie bij HTTP 2xx met
      // lege array. In beide modi (mock én PEP). De detectie kijkt naar het
      // eerste array-veld in `data.data` en meldt "0 resultaten" in de
      // statusregel. Dit voorkomt dat een lege respons als succes-met-data
      // oogt (zie audit U4 + K1).
      // In PEP-modus komt het antwoord uit de echte registers: leeg kan
      // betekenen dat de testdata nog niet geladen is.
      const leegSuffix = (status >= 200 && status < 300 && heeftLeegDataArray(data))
        ? (modus === 'mock' ? ' · 0 resultaten' : ' · 0 resultaten (testdata geladen? Zie Aan de slag)')
        : '';
      $resStat.textContent = `HTTP ${status} · ${modus === 'mock' ? 'mock' : 'PEP'}${leegSuffix}`;
      $res.textContent = JSON.stringify(data, null, 2);
      $resCard.style.display = '';
      // ITEM-0161 fase B , placeholder verdwijnt zodra er een resultaat is.
      togglePlaceholder(false);

      if (status >= 200 && status < 300) {
        markeerEersteQueryGedaan();
      }
    } catch (err) {
      toonFout(`Uitvoering mislukt: ${err.message || err}`);
    } finally {
      $uitvoer.disabled = false;
      $uitvoer.textContent = oudLabel;
    }
  });

  // ── Init: eerste vulling ──────────────────────────────────────────
  injectPlaygroundStijl();
  vulCasusKiezer();
  vulVraagKiezer();
  pasQueryToe(false);
  zetModus('pep');
}

// ── Inline stijlen voor de casus-gedreven playground ────────────────
// Bewust naast de bestaande main.css: houdt de wijzigingen lokaal en
// vermijdt scope-conflicten met de volledige gql-playground. Geen
// decoratieve zijstrepen (plan §5). Highlight-fade via achtergrondkleur
// met transition, geen border-left/right.
function injectPlaygroundStijl() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('lgp-stijl')) return;
  const s = document.createElement('style');
  s.id = 'lgp-stijl';
  s.textContent = `
    /* ── Bedieningsbalk: alles op één uitgelijnde regel (ITEM-0191 A5-A9) ─ */
    /* Compacter dan de default .page-fill-vaste-zone padding, zodat het
       werkgebied ≥ 400px hoogte houdt op viewport 1280x768 (A1). Scope
       via de eigen .lgp-controls-klasse; main.css blijft ongewijzigd
       (A10 lokale fix). Aanvullende scoped padding-reducties (root,
       page-header) staan in een <style>-blok inline in de HTML met
       :has(.lgp-controls) , zie lean-gql-playground.html. */
    #page-container.page--fill .page-fill-vaste-zone.lgp-controls {
      padding: .45rem .7rem; margin-bottom: .4rem;
    }
    .lgp-controls { display:flex; flex-wrap:wrap; align-items:flex-end;
                    gap:.5rem .75rem; }
    .lgp-ctl { display:flex; flex-direction:column; gap:.3rem; position:relative; }
    .lgp-ctl-grow { flex:1; min-width:240px; }
    .lgp-ctl-lbl { font-size:.68rem; font-weight:700; letter-spacing:.03em;
                   text-transform:uppercase; color: var(--kleur-gedempt); }

    /* Custom dropdown-trigger (button) , vervangt <select> (B1). */
    .lgp-sel { width:100%; padding:.55rem 2rem .55rem .7rem;
               border:1px solid var(--kleur-lijn-sterk); border-radius:0;
               background:#fff; color: var(--kleur-inkt);
               font:inherit; font-size:.84rem; cursor:pointer; text-align:left;
               display:flex; align-items:center; gap:.5rem; min-height:40px; }
    .lgp-sel:focus-visible { outline:2px solid var(--kleur-paars); outline-offset:1px; }
    .lgp-sel[aria-expanded="true"] { border-color: var(--kleur-donkergroen);
                                     box-shadow:0 0 0 3px rgba(79,70,229,.12); }
    .lgp-sel-label { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .lgp-sel-caret { color: var(--kleur-gedempt); font-size:.75rem; margin-left:auto; }

    /* Popup-listbox */
    .lgp-sel-popup { position:absolute; top:100%; left:0; right:0; z-index:20;
                     margin:.25rem 0 0; padding:.25rem 0;
                     list-style:none; background:#fff;
                     border:1px solid var(--kleur-lijn-sterk); border-radius:0;
                     box-shadow:0 8px 24px rgba(15,23,42,.12);
                     max-height:22em; overflow-y:auto; }
    .lgp-sel-popup[hidden] { display:none; }
    .lgp-sel-opt { padding:.5rem .7rem; font-size:.84rem;
                   color: var(--kleur-inkt); cursor:pointer; }
    .lgp-sel-opt.is-actief { background: var(--kleur-vlak-zacht);
                             color: var(--kleur-donkergroen); }
    .lgp-sel-opt.is-geselecteerd { font-weight:600; }
    .lgp-sel-opt.is-disabled { color: var(--kleur-gedempt); cursor:not-allowed;
                               background:var(--kleur-vlak-zacht); }
    .lgp-sel-opt.is-disabled.is-actief { background:var(--kleur-vlak-zacht); color: var(--kleur-gedempt); }

    /* Actie-groep rechts: modus-toggle + Uitvoeren op één rij, hint eronder.
       ITEM-0191 A6/A7 , compacte segmented (max 260px), knop ernaast. */
    .lgp-run-group { display:flex; flex-direction:column; gap:.25rem; margin-left:auto; }
    .lgp-run-row { display:flex; align-items:center; gap:.6rem; }
    .lgp-run-hint { font-size:.7rem; color: var(--kleur-gedempt); text-align:right; }

    .lgp-seg { display:inline-flex; border:1px solid var(--kleur-lijn-sterk);
               border-radius:0; padding:2px; background: var(--kleur-vlak-zacht);
               height:40px; max-width:260px; }
    .lgp-seg-btn { border:0; background:transparent; font:inherit; font-size:.8rem;
                   padding:0 .9rem; border-radius:0; cursor:pointer;
                   color: var(--kleur-inkt-2); white-space:nowrap;
                   display:inline-flex; align-items:center; }
    .lgp-seg-btn.actief { background:#fff; color: var(--kleur-donkergroen); font-weight:600;
                          box-shadow:0 1px 3px rgba(15,23,42,.07); }
    .lgp-btn-run { height:40px; padding:0 1.1rem; display:inline-flex;
                   align-items:center; gap:.35rem; }

    /* ── Context-strook (indigo-getint) , apart van de invoer (A8). ─── */
    .lgp-ctxbar { display:flex; align-items:center; flex-wrap:wrap;
                  gap:.3rem 1rem;
                  background: var(--kleur-vlak-zacht);
                  border:1px solid var(--kleur-lijn-sterk);
                  border-radius: 0;
                  padding:.3rem .7rem; margin: 0 0 .35rem;
                  flex:0 0 auto; }
    .lgp-ctx-item { display:flex; align-items:baseline; gap:.5rem;
                    font-size:.82rem; min-width:0; }
    .lgp-ctx-lbl { font-size:.68rem; font-weight:700; letter-spacing:.02em;
                   text-transform:uppercase; color: var(--kleur-donkergroen);
                   white-space:nowrap; }
    .lgp-ctx-val { color: var(--kleur-inkt-2); }
    .lgp-ctx-sep { width:1px; align-self:stretch;
                   background: var(--kleur-lijn-sterk); }

    /* ── Variabelen-inklap: dicht = compacte balk (C2); open = tabel (C3) ─ */
    .lgp-varsblok { flex:0 0 auto; margin:0 0 .35rem; overflow:hidden; }
    .lgp-vars-sum { list-style:none; cursor:pointer;
                    display:flex; align-items:center; gap:.6rem;
                    padding:.3rem .7rem; min-height:0; }
    .lgp-vars-sum::-webkit-details-marker { display:none; }
    .lgp-vars-sum h3 { font-size:.9rem; margin:0; }
    .lgp-vars-chev { color: var(--kleur-donkergroen); font-size:.75rem;
                     transition: transform .15s; display:inline-block; }
    .lgp-varsblok[open] .lgp-vars-chev { transform: rotate(90deg); }
    .lgp-vars-count { font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                      font-size:.7rem; font-weight:600;
                      background: var(--kleur-vlak-zacht);
                      color: var(--kleur-donkergroen);
                      border:1px solid var(--kleur-lijn-sterk);
                      border-radius:0; padding:1px 8px; line-height:1.5; }
    .lgp-vars-preview { font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                        font-size:.72rem; color: var(--kleur-gedempt);
                        white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
                        min-width:0; flex:1; }
    .lgp-varsblok[open] .lgp-vars-preview { display:none; }
    .lgp-varsblok[open] .lgp-vars-sum { border-bottom:1px solid var(--kleur-lijn); }
    .lgp-vars-json-toggle { background:none; border:0; padding:0;
                            color: var(--kleur-donkergroen); font:inherit;
                            font-size:.74rem; font-weight:600; cursor:pointer; }
    .lgp-vars-json-toggle:hover { text-decoration:underline; }
    .lgp-vars-body { padding:0; }
    .lgp-vars-tabel { width:100%; border-collapse:collapse; font-size:.82rem; }
    .lgp-vars-tabel th { text-align:left; font-size:.66rem; text-transform:uppercase;
                         letter-spacing:.04em; color: var(--kleur-gedempt);
                         font-weight:700; padding:.5rem .85rem;
                         border-bottom:1px solid var(--kleur-lijn); }
    .lgp-vars-col-naam { width:220px; }
    .lgp-vars-col-waarde { width:34%; }
    .lgp-vars-tabel td { padding:.5rem .85rem; vertical-align:top;
                         border-bottom:1px solid var(--kleur-lijn); }
    .lgp-vars-tabel tr:last-child td { border-bottom:0; }
    .lgp-vars-naam { font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                     font-size:.78rem; color: var(--kleur-inkt-2); white-space:nowrap; }
    /* ITEM-0191 C4 , code-cellen wrappen op woordgrens (of overflow-punt)
       met overflow-wrap:anywhere; NIET per teken via word-break:break-all.
       Zo blijft een UUID leesbaar op 1-2 regels binnen de waarde-kolom. */
    .lgp-vars-naam code, .lgp-vars-waarde code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size:.78rem;
      background: var(--kleur-vlak-zacht);
      color: var(--kleur-donkergroen);
      border:1px solid var(--kleur-lijn-sterk);
      border-radius:0; padding:1px 6px;
      overflow-wrap: anywhere;
      word-break: normal;
      display:inline-block; max-width:100%;
    }
    .lgp-vars-herkomst { color: var(--kleur-gedempt); font-size:.78rem;
                         line-height:1.4; }
    .lgp-herkomst-link { color: var(--kleur-donkergroen); font-weight:600;
                         text-decoration:none; margin-left:.3rem; white-space:nowrap; }
    .lgp-herkomst-link:hover { text-decoration:underline; }

    /* JSON-editor onder de tabel (verborgen tot user "als JSON bewerken" klikt) */
    .lgp-vars-json { padding:.5rem .85rem .85rem; border-top:1px solid var(--kleur-lijn); }
    .lgp-vars-json label { display:block; font-size:.72rem; font-weight:600;
                           text-transform:uppercase; letter-spacing:.05em;
                           color: var(--kleur-gedempt); margin-bottom:.25rem; }
    .lgp-vars-json textarea { width:100%; min-height:6em;
                              font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
                              font-size:.8rem; padding:.4rem .5rem;
                              border:1px solid var(--kleur-lijn-sterk); border-radius:0; }

    /* Highlight-fade bij casus-/vraag-wissel (AC-B2). */
    .lgp-vars-rij { transition: background-color .6s ease-out; }
    .lgp-vars-rij--wissel { background:var(--kleur-vlak-zacht); }

    /* sr-only voor visueel verborgen labels (accessible name behouden). */
    .lgp-controls .sr-only, .lgp-werkgebied .sr-only {
      position:absolute; width:1px; height:1px; padding:0; margin:-1px;
      overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0;
    }

    /* ITEM-0190 (ZIN-huisstijl update ITEM-0226): WCAG AA contrast op het
       resultaatpaneel. #lgp-resultaat heeft inline background:transparent
       boven een witte .card. De globale .code-block-kleur (licht, bedoeld
       voor de donkere .code-block-achtergrond) geeft op wit onvoldoende
       contrast. Deze scoped override zet ALLEEN dit paneel op inkt
       (ruim boven WCAG AAA op wit). De andere .code-block-instanties
       (token-inspector, snel-token, autorisatie-viewer, de
       lgp-req-headers/body/curl-blocks in dezelfde playground) blijven
       op de donkere .code-block-achtergrond met de lichte tekstkleur. */
    #lgp-resultaat { color: var(--kleur-inkt); }

    /* ITEM-0191 A3 (dev-iter 1) , REAL fix voor "waarom is de response
       maar een half window? Daar is meer ruimte, maar die is nu wit".
       Root cause: components.css r506 (.code-block.scrollable) legt op
       #lgp-resultaat een max-height:320px met eigen overflow-y:auto op
       de <pre>. De card-body eromheen ([data-lgp-resultaat-scroll],
       flex:1) vult wél de volle werkgebied-hoogte, maar de <pre> stopt
       op 320px → ~31px witruimte eronder en scroll gebeurt binnen de
       pre (320px) i.p.v. over de volle werkgebied-hoogte.
       Fix: SCOPED alleen op #lgp-resultaat de cap opheffen. Zo groeit
       de pre tot content-hoogte en wordt de card-body de enige scroller
       over de volle beschikbare hoogte. De andere .code-block.scrollable-
       instanties (#lgp-req-body, #lgp-req-curl) houden hun max-height
       zoals bedoeld , die staan in de compacte "Toon request"-flow.
       LET OP: 'overflow' shorthand (niet alleen overflow-y). Reden:
       .code-block heeft 'overflow-x: auto'. Als één as auto is,
       promoveert de browser een andere 'visible'-as automatisch naar
       'auto' (CSS-spec). Alleen door BEIDE assen op visible te zetten
       laten we de pre volledig door de card-body scrollen. */
    #lgp-resultaat.code-block.scrollable {
      max-height: none;
      overflow: visible;
    }
  `;
  document.head.appendChild(s);
}

// Kleine local HTML-escape (afhankelijkheden-vrij).
function escHtml(s) {
  if (s == null) return '';
  return String(s).replace(/[&<>"']/g, (m) => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
  }[m]));
}

// Registreer op window zodat app.js hem kan aanroepen.
if (typeof window !== 'undefined') {
  window.init_lean_gql_playground = init_lean_gql_playground;
  window._leanGqlInitFn = init_lean_gql_playground;
}

// Export voor Node-tests (browser negeert dit).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CURATED_QUERIES,
    EIGEN_QUERY_RECEPT,
    PEP_ENDPOINT,
    MOCK_ENDPOINT,
    entriesVoorRegister,
    receptVoor,
    tokenRequestBody,
    TOKEN_TTL,
    bouwHttpRequest,
    bouwCurl,
    veiligParseVars,
    markeerEersteQueryGedaan,
    LS_PLAYGROUND_EERSTE_QUERY,
    // ITEM-0151 pure functies
    QUERY_VOLGORDE,
    VRAAG_LABELS,
    QUERY_ACTOR,
    QUERY_FIXTURE,
    DEFAULT_CASUS,
    DEFAULT_QUERY,
    casuscodeUitUrl,
    casussenBeschikbaarVoor,
    kiesQueryVoorCasus,
    primairRecordVoor,
    variabelenVoorCasus,
    jouwRolVoor,
    herkomstVoor,
    verwachtVoor,
    pepReceptVoorCasus,
    alleCasussenVoorKiezer,
    casusLabel,
    // ITEM-0188 U4 , pure helper voor 0-resultaten-detectie.
    heeftLeegDataArray,
    // ITEM-0191 , datagestuurde effectieve query voor gecombineerde presentatie-sleutels.
    effectieveQueryKey,
  };
}

// Ook op window plaatsen zodat integratie-tests (Playwright) en de
// developer-console de pure functies kunnen aanroepen (AC-A18:
// window-export + module.exports-guard).
if (typeof window !== 'undefined') {
  window.LeanGqlPlayground = {
    CURATED_QUERIES,
    QUERY_VOLGORDE,
    VRAAG_LABELS,
    DEFAULT_CASUS,
    DEFAULT_QUERY,
    casuscodeUitUrl,
    casussenBeschikbaarVoor,
    kiesQueryVoorCasus,
    variabelenVoorCasus,
    jouwRolVoor,
    herkomstVoor,
    verwachtVoor,
    pepReceptVoorCasus,
    alleCasussenVoorKiezer,
    casusLabel,
    heeftLeegDataArray,
    effectieveQueryKey,
  };
}

} // ── einde double-load guard ──
