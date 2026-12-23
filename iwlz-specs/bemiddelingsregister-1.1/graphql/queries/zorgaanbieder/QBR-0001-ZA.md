---
code: QBR-0001-ZA
type: graphql-query
model: bemiddelingsregister-1.1
actor: Zorgaanbieder
operatie: query
operatie-naam: Bemiddelingspecificatie
bron-url: https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/zorgaanbieder/QBR-0001-ZA.graphql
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

# QBR-0001-ZA

## Beschrijving

QBR-0001-ZA.graphql
Query voor Zorgaanbieder op Bemiddelingsregister
Verplichte input:
- bemiddelingspecificatieID = te raadplegen bemiddelingsspecificatie
- agbcode instelling = eigen agbcode raadpleger

## Eigenschappen

- **Actor:** Zorgaanbieder
- **Operatie:** `query Bemiddelingspecificatie`

## Query

```graphql
# QBR-0001-ZA.graphql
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
}
```

## Bron

- Canoniek: [gql-query/zorgaanbieder/QBR-0001-ZA.graphql](https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/zorgaanbieder/QBR-0001-ZA.graphql)
- Opgehaald: 2026-12-22
