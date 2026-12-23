---
code: QIR-0002-ZA
type: graphql-query
model: indicatieregister-2
actor: Zorgaanbieder
operatie: query
operatie-naam: WlzIndicatie
bron-url: https://github.com/iStandaarden/iWlz-indicatie/blob/Indicatieregister-2/v1.7.1/gql-query/zorgaanbieder/QIR-0002-ZA.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - indicatieregister-2
  - graphql-query
  - zorgaanbieder
productset-status: actief
---

# QIR-0002-ZA

## Beschrijving

QIR-0002-ZA.graphql
Query voor zorgaanbieder
Verplichte input:
- wlzIndicatieID = te raadplegen WlzIndicatie
versie 1.0.0 - 2025-03-06

## Eigenschappen

- **Actor:** Zorgaanbieder
- **Operatie:** `query WlzIndicatie`

## Query

```graphql
# QIR-0002-ZA.graphql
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
}
```

## Bron

- Canoniek: [gql-query/zorgaanbieder/QIR-0002-ZA.graphql](https://github.com/iStandaarden/iWlz-indicatie/blob/Indicatieregister-2/v1.7.1/gql-query/zorgaanbieder/QIR-0002-ZA.graphql)
- Opgehaald: 2026-12-22
