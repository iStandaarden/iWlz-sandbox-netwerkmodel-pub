---
code: QBR-0011-CIZ
type: graphql-query
model: bemiddelingsregister-1
actor: CIZ
operatie: query
operatie-naam: Bemiddeling
bron-url: https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1/v1.3.1/gql-query/ciz/QBR-0011-CIZ.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1
  - graphql-query
  - ciz
productset-status: actief
---

# QBR-0011-CIZ

## Beschrijving

QBR-0011-CIZ.graphql
Query voor CIZ op Bemiddelingsregister t.b.v ophalen uitvoerende zorgkantoren
Verplichte input:
- wlzIndicatieID

## Eigenschappen

- **Actor:** CIZ
- **Operatie:** `query Bemiddeling`

## Query

```graphql
# QBR-0011-CIZ.graphql
# Query voor CIZ op Bemiddelingsregister t.b.v ophalen uitvoerende zorgkantoren
# Verplichte input:
# - wlzIndicatieID
#

query Bemiddeling(
    $wlzIndicatieID: UUID!
){
    bemiddeling(
        where: { 
            wlzIndicatieID: { eq: $wlzIndicatieID }
        }
    ) {
        wlzIndicatieID
        bemiddelingspecificatie {
            uitvoerendZorgkantoor
        }
    }
}
```

## Bron

- Canoniek: [gql-query/ciz/QBR-0011-CIZ.graphql](https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1/v1.3.1/gql-query/ciz/QBR-0011-CIZ.graphql)
- Opgehaald: 2026-12-22
