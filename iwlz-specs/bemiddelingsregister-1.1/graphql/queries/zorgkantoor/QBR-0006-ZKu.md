---
code: QBR-0006-ZKu
type: graphql-query
model: bemiddelingsregister-1.1
actor: Zorgkantoor
operatie: query
operatie-naam: Bemiddelingspecificatie
bron-url: https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/zorgkantoor/QBR-0006-ZKu.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - graphql-query
  - zorgkantoor
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# QBR-0006-ZKu

## Beschrijving

QBR-0006-ZKu.graphql
Query voor uitvoerend Zorgkantoor op Bemiddelingsregister
Verplichte input:
- bemiddelingspecificatieID - eigen bemiddelingsspecificatie
- uzovicode zorgkantoor
- toewijzing Ingangsdatum bijv. 2020-02-19
- vaststelling moment bijv. 2020-02-09T13:47:16.000+01:00
- dag vaststelling moment bijv. 2020-02-09

## Eigenschappen

- **Actor:** Zorgkantoor
- **Operatie:** `query Bemiddelingspecificatie`

## Query

```graphql
# QBR-0006-ZKu.graphql
# Query voor uitvoerend Zorgkantoor op Bemiddelingsregister
# Verplichte input:
#   - bemiddelingspecificatieID - eigen bemiddelingsspecificatie
#   - uzovicode zorgkantoor
#   - toewijzing Ingangsdatum bijv. 2020-02-19
#   - vaststelling moment bijv. 2020-02-09T13:47:16.000+01:00
#   - dag vaststelling moment bijv. 2020-02-09


query Bemiddelingspecificatie(
    $bemiddelingspecificatieID: UUID!
    $uitvoerendZorgkantoor: String!
    $toewijzingIngangsdatum: Date!
    $vaststellingMoment: DateTime! 
    $dagVaststellingMoment: Date!
) {
    bemiddelingspecificatie(
        where: {
            bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }
            uitvoerendZorgkantoor: { eq: $uitvoerendZorgkantoor }
            toewijzingIngangsdatum: { eq: $toewijzingIngangsdatum }
            vaststellingMoment: {eq: $vaststellingMoment }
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
                                or: [{ einddatum: { eq: null } }, 
                                { einddatum: { gte: $toewijzingIngangsdatum } },
                                { einddatum: {gte: $dagVaststellingMoment }}]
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
                            and: [
                                {
                                    or: [{ einddatum: { eq: null } }, 
                                    { einddatum: { gte: $toewijzingIngangsdatum } },
                                    { einddatum: {gte: $dagVaststellingMoment }}]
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
                                or: [{ einddatum: { eq: null } }, 
                                { einddatum: { gte: $toewijzingIngangsdatum } },
                                { einddatum: {gte: $dagVaststellingMoment }}]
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
                                or: [{ toewijzingEinddatum: { eq: null } }, 
                                { toewijzingEinddatum: { gte: $toewijzingIngangsdatum } },
                                { toewijzingEinddatum: {gte: $dagVaststellingMoment }}]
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
                pgbPercentage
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
                                or: [{ einddatum: { eq: null } }, 
                                { einddatum: { gte: $toewijzingIngangsdatum } },
                                {einddatum: {gte: $dagVaststellingMoment }}]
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
}
```

## Bron

- Canoniek: [gql-query/zorgkantoor/QBR-0006-ZKu.graphql](https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/zorgkantoor/QBR-0006-ZKu.graphql)
- Opgehaald: 2026-12-22
