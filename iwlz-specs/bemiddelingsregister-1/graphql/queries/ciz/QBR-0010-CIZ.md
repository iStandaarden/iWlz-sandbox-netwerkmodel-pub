---
code: QBR-0010-CIZ
type: graphql-query
model: bemiddelingsregister-1
actor: CIZ
operatie: query
operatie-naam: Bemiddeling
bron-url: https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1/v1.3.1/gql-query/ciz/QBR-0010-CIZ.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1
  - graphql-query
  - ciz
productset-status: actief
---

# QBR-0010-CIZ

## Beschrijving

QBR-0010-CIZ.graphql
Query voor CIZ op Bemiddelingsregister
Verplichte input:
- wlzIndicatieID

## Eigenschappen

- **Actor:** CIZ
- **Operatie:** `query Bemiddeling`

## Query

```graphql
# QBR-0010-CIZ.graphql
# Query voor CIZ op Bemiddelingsregister
# Verplichte input:
#   - wlzIndicatieID 
#   

query Bemiddeling(
  $wlzIndicatieID: UUID!
) {
  bemiddeling(
    where: {
      wlzIndicatieID: { eq: $wlzIndicatieID }
    }
  ) {
    wlzIndicatieID
    verantwoordelijkZorgkantoor
  }
}
```

## Bron

- Canoniek: [gql-query/ciz/QBR-0010-CIZ.graphql](https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1/v1.3.1/gql-query/ciz/QBR-0010-CIZ.graphql)
- Opgehaald: 2026-12-22
