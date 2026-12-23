---
code: QBR-0002-ZA
type: graphql-query
model: bemiddelingsregister-1.1
actor: Zorgaanbieder
operatie: query
operatie-naam: Bemiddelingspecificatie
bron-url: https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/zorgaanbieder/QBR-0002-ZA.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - graphql-query
  - zorgaanbieder
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# QBR-0002-ZA

## Beschrijving

QBR-0002-ZA.graphql
Query voor Zorgaanbieder op Bemiddelingsregister
Verplichte input:
- bemiddelingspecificatieID
- agbcode instelling
- toewijzing Ingangsdatum bijv. 2020-02-19
- vaststelling moment bijv. 2020-02-09T13:47:16.000+01:00
- dag vaststelling moment bijv. 2020-02-09
- toewijzing Einddatum bijv. 2024-03-17


Query

## Eigenschappen

- **Actor:** Zorgaanbieder
- **Operatie:** `query Bemiddelingspecificatie`

## Query

```graphql
# QBR-0002-ZA.graphql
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
  }
```

## Bron

- Canoniek: [gql-query/zorgaanbieder/QBR-0002-ZA.graphql](https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/zorgaanbieder/QBR-0002-ZA.graphql)
- Opgehaald: 2026-12-22
