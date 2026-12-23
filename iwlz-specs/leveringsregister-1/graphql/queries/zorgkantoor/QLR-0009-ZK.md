---
code: QLR-0009-ZK
type: graphql-query
model: leveringsregister-1
actor: Zorgkantoor
operatie: query
operatie-naam: Levering
bron-url: https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-query/zorgkantoor/QLR-0009-ZK.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - graphql-query
  - zorgkantoor
productset-status: actief
---

# QLR-0009-ZK

## Beschrijving

QLR-0009-ZK.graphql
Query voor uitvoerend zorgkantoor op Leveringsregister, raadplegen status Levering informatieve bemiddelingspecificatie
Verplichte input:
- bemiddelingspecificatieID

## Eigenschappen

- **Actor:** Zorgkantoor
- **Operatie:** `query Levering`

## Query

```graphql
# QLR-0009-ZK.graphql
# Query voor uitvoerend zorgkantoor op Leveringsregister, raadplegen status Levering informatieve bemiddelingspecificatie
# Verplichte input:
# - bemiddelingspecificatieID

query Levering($bemiddelingspecificatieID: UUID!) {
  levering(
    where: {
      bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID }
    }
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

- Canoniek: [gql-query/zorgkantoor/QLR-0009-ZK.graphql](https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-query/zorgkantoor/QLR-0009-ZK.graphql)
- Opgehaald: 2026-12-22
