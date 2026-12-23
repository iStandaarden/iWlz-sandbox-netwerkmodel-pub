---
code: QLR-0006-ZK
type: graphql-query
model: leveringsregister-1
actor: Zorgkantoor
operatie: query
operatie-naam: Leveringperiode
bron-url: https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-query/zorgkantoor/QLR-0006-ZK.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - graphql-query
  - zorgkantoor
productset-status: actief
---

# QLR-0006-ZK

## Beschrijving

QLR-0006-ZK.graphql
Query voor zorgkantoor op Leveringsregister
volledig overzicht vanuit een leveringperiode
Verplichte input:
- leveringperiodeID (uit notificatie)
- bemiddelingspecificatieID (uit notificatie)

## Eigenschappen

- **Actor:** Zorgkantoor
- **Operatie:** `query Leveringperiode`

## Query

```graphql
# QLR-0006-ZK.graphql
# Query voor zorgkantoor op Leveringsregister
# volledig overzicht vanuit een leveringperiode
# Verplichte input:
#  - leveringperiodeID (uit notificatie)
#  - bemiddelingspecificatieID (uit notificatie)

query Leveringperiode(
  $leveringperiodeID: UUID!
  $bemiddelingspecificatieID: UUID!
) {
  leveringperiode(where: { leveringperiodeID: { eq: $leveringperiodeID } }) {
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
      # Verzoek mag hier (nog) niet worden opgevraagd omdat deze query ook voor een uitvoerend zorgkantoor van toepassing is
    }
  }
}
```

## Bron

- Canoniek: [gql-query/zorgkantoor/QLR-0006-ZK.graphql](https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-query/zorgkantoor/QLR-0006-ZK.graphql)
- Opgehaald: 2026-12-22
