---
code: QBR-0008-ZKn
type: graphql-query
model: bemiddelingsregister-1.1
actor: Zorgkantoor
operatie: query
operatie-naam: Overdracht
bron-url: https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/zorgkantoor/QBR-0008-ZKn.graphql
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

# QBR-0008-ZKn

## Beschrijving

QBR-0008-ZKn.graphql
Query voor nieuw verantwoordelijk Zorgkantoor op Bemiddelingsregister
Verplichte input:
- overdrachtID = te raadplegen overdracht
- eigen uzovicode nieuw verantwoordelijke zorgkantoor
- overdrachtDatum
- overdrachtDatumMinus1Dag

## Eigenschappen

- **Actor:** Zorgkantoor
- **Operatie:** `query Overdracht`

## Query

```graphql
# QBR-0008-ZKn.graphql
# Query voor nieuw verantwoordelijk Zorgkantoor op Bemiddelingsregister
# Verplichte input:
#   - overdrachtID = te raadplegen overdracht
#   - eigen uzovicode nieuw verantwoordelijke zorgkantoor
#   - overdrachtDatum
#   - overdrachtDatumMinus1Dag

query Overdracht(
  $overdrachtID: UUID!
  $verantwoordelijkZorgkantoor: String!
  $overdrachtDatum: Date!
  $overdrachtDatumMinus1Dag: Date!
) {
  overdracht(
    where: {
      overdrachtID: { eq: $overdrachtID }
      verantwoordelijkZorgkantoor: { eq: $verantwoordelijkZorgkantoor }
      overdrachtDatum: { eq: $overdrachtDatum }
    }
  ) {
    overdrachtID
    verantwoordelijkZorgkantoor
    overdrachtDatum
    verhuisDatum
    vaststellingMoment
    bemiddeling {
      bemiddelingID
      wlzIndicatieID
      verantwoordelijkZorgkantoor
      verantwoordelijkheidIngangsdatum
      verantwoordelijkheidEinddatum
      client {
        clientID
        bsn
        leefeenheid
        huisarts
        communicatievorm
        taal
        contactgegevens(
          where: {
            or: [
              { einddatum: { gte: $overdrachtDatumMinus1Dag } }
              { einddatum: { eq: null } }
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
          emailadres
          telefoonnummer01
          landnummer01
          telefoonnummer02
          landnummer02
          ingangsdatum
          einddatum
        }
        contactpersoon(
          where: {
            or: [
              { einddatum: { gte: $overdrachtDatumMinus1Dag } }
              { einddatum: { eq: null } }
            ]
          }
        ) {
          contactpersoonID
          contactgegevens(
            where: {
            or: [
              { einddatum: { gt: $overdrachtDatumMinus1Dag } }
              { einddatum: { eq: null } }
            ]
          }
          ) {
            contactpersoonContactgegevensID
            adressoort
            straatnaam
            huisnummer
            huisnummertoevoeging
            postcode
            plaatsnaam
            land
            emailadres
            telefoonnummer01
            landnummer01
            telefoonnummer02
            landnummer02
            ingangsdatum
            einddatum
          }
          relatienummer
          volgorde
          soortRelatie
          rol
          relatienummer
          geslachtsnaam
          voorvoegselGeslachtsnaam
          voornamen
          voorletters
          roepnaam
          naamgebruik
          geslacht
          geboortedatum
          geboortedatumgebruik
          ingangsdatum
          einddatum
        }
      }
      regiehouder(
        where: {
          ingangsdatum: { ngt: $overdrachtDatum }
          or: [
            { einddatum: { gte: $overdrachtDatumMinus1Dag } }
            { einddatum: { eq: null } }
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
    overdrachtspecificatie {
      overdrachtspecificatieID
      leveringsstatus
      leveringsstatusClassificatie
      oorspronkelijkeToewijzingEinddatum
      bemiddelingspecificatie {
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
    }
  }
}
```

## Bron

- Canoniek: [gql-query/zorgkantoor/QBR-0008-ZKn.graphql](https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/zorgkantoor/QBR-0008-ZKn.graphql)
- Opgehaald: 2026-12-22
