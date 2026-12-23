---
code: QLR-0004-ZK
type: graphql-query
model: leveringsregister-1
actor: Zorgkantoor
operatie: query
operatie-naam: Verzoek
bron-url: https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-query/zorgkantoor/QLR-0004-ZK.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - graphql-query
  - zorgkantoor
productset-status: actief
---

# QLR-0004-ZK

## Beschrijving

QLR-0004-ZK.graphql
Query voor zorgkantoor op Leveringsregister
Verplichte input:
- verzoekID (uit notificatie)
- bemiddelingspecificatieID (uit notificatie)

## Eigenschappen

- **Actor:** Zorgkantoor
- **Operatie:** `query Verzoek`

## Query

```graphql
# QLR-0004-ZK.graphql
# Query voor zorgkantoor op Leveringsregister
# Verplichte input:
#   - verzoekID (uit notificatie)
#   - bemiddelingspecificatieID (uit notificatie)

query Verzoek(
    $verzoekID: UUID!
    $bemiddelingspecificatieID: UUID!
){
    verzoek(
        where:{ 
            verzoekID: {eq: $verzoekID}
        }
    ){
        verzoekID
        verzoekdatum
        product
        toewijzingSoort
        leveringsvorm
        volume
        eenheid
        frequentie
        doelmatig
        toeslagreden
        verantwoord
        verzoekAanbieders{
            verzoekAanbiederID
            aanbieder
            toewijzingIngangsdatum
            toewijzingEinddatum
            toewijzingPercentage
            opname
            regiehouder
        }
        levering(
                where: {
                    bemiddelingspecificatieID: {eq: $bemiddelingspecificatieID}
                }
            )
        {
            leveringID
            bemiddelingspecificatieID 
            client{
                clientID
                bsn
            }
        }
    }
}
```

## Bron

- Canoniek: [gql-query/zorgkantoor/QLR-0004-ZK.graphql](https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-query/zorgkantoor/QLR-0004-ZK.graphql)
- Opgehaald: 2026-12-22
