---
code: QLR-0003-ZK
type: graphql-query
model: leveringsregister-1
actor: Zorgkantoor
operatie: query
operatie-naam: Levering
bron-url: https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/gql-query/zorgkantoor/QLR-0003-ZK.graphql
bron-opgehaald: "2026-06-24"
tags:
  - iwlz
  - leveringsregister-1
  - graphql-query
  - zorgkantoor
productset-status: actief
---

# QLR-0003-ZK

## Beschrijving

QLR-0003-ZK.graphql
Query voor zorgkantoor op Leveringsregister
Verplichte input:
- bemiddelingspecificatieID

Query

## Eigenschappen

- **Actor:** Zorgkantoor
- **Operatie:** `query Levering`

## Query

```graphql
# QLR-0003-ZK.graphql
# Query voor zorgkantoor op Leveringsregister
# Verplichte input:
#   - bemiddelingspecificatieID

#Query
query Levering($bemiddelingspecificatieID: UUID!) {
  levering(
    where: { bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID } }
  ) {
    leveringID
    bemiddelingspecificatieID
    client {
      clientID
      bsn
    }
    leveringperiodes {
      leveringperiodeID
      ingangsdatum
      vaststellingMoment
      sleuteldatum
      einddatum
      beeindigingReden
      aanbiederBestemming
      behandelingperiodes {
        behandelingperiodeID
        ingangsdatum
        einddatum
      }
    }
    uitstelperiodes {
      uitstelperiodeID
      ingangsdatum
      vaststellingMoment
      reden
      leveringsstatus
      leveringsstatusClassificatie
      einddatum
    }
    afstel {
      afstelID
      afsteldatum
      vaststellingMoment
      reden
      aanbiederBestemming
    }
  }
}
```

## Bron

- Canoniek: [gql-query/zorgkantoor/QLR-0003-ZK.graphql](https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/gql-query/zorgkantoor/QLR-0003-ZK.graphql)
- Opgehaald: 2026-06-24
