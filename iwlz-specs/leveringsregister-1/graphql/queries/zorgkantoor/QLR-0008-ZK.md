---
code: QLR-0008-ZK
type: graphql-query
model: leveringsregister-1
actor: Zorgkantoor
operatie: query
operatie-naam: Afstel
bron-url: https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-query/zorgkantoor/QLR-0008-ZK.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - graphql-query
  - zorgkantoor
productset-status: actief
---

# QLR-0008-ZK

## Beschrijving

QLR-0007-ZK.graphql
Query voor zorgkantoor op Leveringsregister
volledig overzicht vanuit een afstel
Verplichte input:
- afstelID (uit notificatie)
- bemiddelingspecificatieID (uit notificatie)

## Eigenschappen

- **Actor:** Zorgkantoor
- **Operatie:** `query Afstel`

## Query

```graphql
# QLR-0007-ZK.graphql
# Query voor zorgkantoor op Leveringsregister
# volledig overzicht vanuit een afstel
# Verplichte input:
#   - afstelID (uit notificatie)
#   - bemiddelingspecificatieID (uit notificatie)

query Afstel($afstelID: UUID!, $bemiddelingspecificatieID: UUID!) {
  afstel(where: { afstelID: { eq: $afstelID } }) {
    afstelID
    afsteldatum
    vaststellingMoment
    reden
    aanbiederBestemming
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
      # afstel hoeft niet extra opgevraagd te worden omdat we vanuit afstel al in de context zitten en er maar 1 afstel per levering kan zijn
      # Verzoek mag hier (nog) niet worden opgevraagd omdat deze query ook voor een uitvoerend zorgkantoor van toepassing is
    }
  }
}
```

## Bron

- Canoniek: [gql-query/zorgkantoor/QLR-0008-ZK.graphql](https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-query/zorgkantoor/QLR-0008-ZK.graphql)
- Opgehaald: 2026-12-22
