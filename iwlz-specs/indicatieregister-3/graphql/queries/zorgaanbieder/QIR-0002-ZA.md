---
code: QIR-0002-ZA
type: graphql-query
model: indicatieregister-3
actor: Zorgaanbieder
operatie: query
operatie-naam: WlzIndicatie
bron-url: https://github.com/iStandaarden/iWlz-indicatie/blob/Indicatieregister-3/v1.7.2/gql-query/zorgaanbieder/QIR-0002-ZA.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - indicatieregister-3
  - graphql-query
  - zorgaanbieder
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# QIR-0002-ZA

## Beschrijving

QIR-0002-ZA.graphql
Query voor zorgaanbieder
Gebaseerd op Indicatieregister 3
Verplichte input:
- wlzIndicatieID = te raadplegen WlzIndicatie
versie 1.2.0 - 2026-02-03

## Eigenschappen

- **Actor:** Zorgaanbieder
- **Operatie:** `query WlzIndicatie`

## Query

```graphql
# QIR-0002-ZA.graphql
# Query voor zorgaanbieder
# Gebaseerd op Indicatieregister 3
# Verplichte input:
#   - wlzIndicatieID = te raadplegen WlzIndicatie
# versie 1.2.0 - 2026-02-03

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
        vervallenGeldigheid {
            vervallenGeldigheidID
            vervaldatum
            vaststellingmoment
            reden
            nieuwVerantwoordelijkZorgkantoor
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

- Canoniek: [gql-query/zorgaanbieder/QIR-0002-ZA.graphql](https://github.com/iStandaarden/iWlz-indicatie/blob/Indicatieregister-3/v1.7.2/gql-query/zorgaanbieder/QIR-0002-ZA.graphql)
- Opgehaald: 2026-12-22
