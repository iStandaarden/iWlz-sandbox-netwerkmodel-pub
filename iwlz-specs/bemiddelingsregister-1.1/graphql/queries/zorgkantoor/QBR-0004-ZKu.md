---
code: QBR-0004-ZKu
type: graphql-query
model: bemiddelingsregister-1.1
actor: Zorgkantoor
operatie: query
operatie-naam: Bemiddelingspecificatie
bron-url: https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/zorgkantoor/QBR-0004-ZKu.graphql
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

# QBR-0004-ZKu

## Beschrijving

QBR-0004-ZKu.graphql
Query voor uitvoerend Zorgkantoor op Bemiddelingsregister
Verplichte input:
- bemiddelingspecificatieID = te raadplegen bemiddelingsspecificatie
- uitvoerendZorgkantoor = eigen uzovi code raadpleger

## Eigenschappen

- **Actor:** Zorgkantoor
- **Operatie:** `query Bemiddelingspecificatie`

## Query

```graphql
# QBR-0004-ZKu.graphql
# Query voor uitvoerend Zorgkantoor op Bemiddelingsregister
# Verplichte input:
#   - bemiddelingspecificatieID = te raadplegen bemiddelingsspecificatie
#   - uitvoerendZorgkantoor = eigen uzovi code raadpleger

query Bemiddelingspecificatie(
  $bemiddelingspecificatieID: UUID!
  $uitvoerendZorgkantoor: String!
) {
  bemiddelingspecificatie(
    where: {
      bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }
      uitvoerendZorgkantoor: { eq: $uitvoerendZorgkantoor }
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
      # Overige Bemiddelingspecificaties van de bemiddeling mag je niet ophalen zonder datumfilter
      client {
        bsn
        clientID
        taal
        communicatievorm
        huisarts
        leefeenheid
      # Sub entiteiten van de client mag je niet ophalen zonder datumfilter
      }
    }
  }
}
```

## Bron

- Canoniek: [gql-query/zorgkantoor/QBR-0004-ZKu.graphql](https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/zorgkantoor/QBR-0004-ZKu.graphql)
- Opgehaald: 2026-12-22
