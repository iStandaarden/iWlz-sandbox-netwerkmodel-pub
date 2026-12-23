---
code: QLR-0002-ZA
type: graphql-query
model: leveringsregister-1
actor: Aanbieder
operatie: query
operatie-naam: VerzoekAanbieder
bron-url: https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-query/aanbieder/QLR-0002-ZA.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - graphql-query
  - aanbieder
productset-status: actief
---

# QLR-0002-ZA

## Beschrijving

QLR-0002-ZA.graphql
Query voor aanbieders op Leveringsregister
Verplichte input:
- verzoekAanbiederID
- agbcode aanbieder

## Eigenschappen

- **Actor:** Aanbieder
- **Operatie:** `query VerzoekAanbieder`

## Query

```graphql
# QLR-0002-ZA.graphql
# Query voor aanbieders op Leveringsregister 
# Verplichte input:
#   - verzoekAanbiederID
#   - agbcode aanbieder


query VerzoekAanbieder(
    $verzoekAanbiederID: UUID!
    $aanbieder: String!
){
    verzoekAanbieder(
        where:{
            verzoekAanbiederID: {eq: $verzoekAanbiederID}
            aanbieder: {eq: $aanbieder}
        }
    ){
        verzoekAanbiederID
        aanbieder
        toewijzingIngangsdatum
        toewijzingEinddatum
        toewijzingPercentage
        opname
        regiehouder
        verzoek{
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
            levering{
                leveringID
                client{
                    clientID
                    bsn 
                }
            }
            # De overige nodes mogen niet worden opgevraagd, via dit verzoek.
        }
    }
}
```

## Bron

- Canoniek: [gql-query/aanbieder/QLR-0002-ZA.graphql](https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-query/aanbieder/QLR-0002-ZA.graphql)
- Opgehaald: 2026-12-22
