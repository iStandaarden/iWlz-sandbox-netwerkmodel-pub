---
code: QLR-0007-ZK
type: graphql-query
model: leveringsregister-1
actor: Zorgkantoor
operatie: query
operatie-naam: Uitstelperiode
bron-url: https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-query/zorgkantoor/QLR-0007-ZK.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - graphql-query
  - zorgkantoor
productset-status: actief
---

# QLR-0007-ZK

## Beschrijving

QLR-0007-ZK.graphql
Query voor zorgkantoor op Leveringsregister
volledig overzicht vanuit een uitstelperiode
Verplichte input:
- uitstelperiodeID (uit notificatie)
- bemiddelingspecificatieID (uit notificatie)

## Eigenschappen

- **Actor:** Zorgkantoor
- **Operatie:** `query Uitstelperiode`

## Query

```graphql
# QLR-0007-ZK.graphql
# Query voor zorgkantoor op Leveringsregister
# volledig overzicht vanuit een uitstelperiode
# Verplichte input:
#  - uitstelperiodeID (uit notificatie)
#  - bemiddelingspecificatieID (uit notificatie)

query Uitstelperiode(
  $uitstelperiodeID: UUID!
  $bemiddelingspecificatieID: UUID!
) {
  uitstelperiode(where: { uitstelperiodeID: { eq: $uitstelperiodeID } }) {
    uitstelperiodeID
    ingangsdatum
    vaststellingMoment
    reden
    leveringsstatus
    leveringsstatusClassificatie
    einddatum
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

- Canoniek: [gql-query/zorgkantoor/QLR-0007-ZK.graphql](https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-query/zorgkantoor/QLR-0007-ZK.graphql)
- Opgehaald: 2026-12-22
