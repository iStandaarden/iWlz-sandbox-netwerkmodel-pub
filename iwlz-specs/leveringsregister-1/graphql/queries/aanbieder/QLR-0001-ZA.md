---
code: QLR-0001-ZA
type: graphql-query
model: leveringsregister-1
actor: Aanbieder
operatie: query
operatie-naam: Levering
bron-url: https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-query/aanbieder/QLR-0001-ZA.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - graphql-query
  - aanbieder
productset-status: actief
---

# QLR-0001-ZA

## Beschrijving

QLR-0001-ZA.graphql
Query voor aanbieder op Leveringsregister, raadplegen status Levering informatieve bemiddelingspecificatie
Verplichte input:

- bemiddelingspecificatieIDInformatief

## Eigenschappen

- **Actor:** Aanbieder
- **Operatie:** `query Levering`

## Query

```graphql
# QLR-0001-ZA.graphql
# Query voor aanbieder op Leveringsregister, raadplegen status Levering informatieve bemiddelingspecificatie
# Verplichte input:

# - bemiddelingspecificatieIDInformatief


query Levering(
    $bemiddelingspecificatieIDInformatief: UUID!

) {
    levering(
        where: {
            bemiddelingspecificatieID: {eq: $bemiddelingspecificatieIDInformatief}
        }
    ){
        leveringID
        bemiddelingspecificatieID
        client{
            clientID
            bsn
        }
        leveringperiodes{
            leveringperiodeID
            ingangsdatum
            vaststellingMoment
            sleuteldatum
            einddatum
            beeindigingReden
            aanbiederBestemming
            behandelingperiodes{
                behandelingperiodeID
                ingangsdatum
                einddatum
            }
        }
        uitstelperiodes{
            uitstelperiodeID
            ingangsdatum
            vaststellingMoment
            reden
            leveringsstatus
            leveringsstatusClassificatie
            einddatum
        }
        afstel{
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

- Canoniek: [gql-query/aanbieder/QLR-0001-ZA.graphql](https://github.com/iStandaarden/iWlz-levering/blob/Leveringsregister-1/v1.0.0-rc.6/gql-query/aanbieder/QLR-0001-ZA.graphql)
- Opgehaald: 2026-12-22
