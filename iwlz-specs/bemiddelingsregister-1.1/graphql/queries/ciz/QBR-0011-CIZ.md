---
code: QBR-0011-CIZ
type: graphql-query
model: bemiddelingsregister-1.1
actor: CIZ
operatie: query
operatie-naam: Bemiddeling
bron-url: https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/ciz/QBR-0011-CIZ.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - graphql-query
  - ciz
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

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

- Canoniek: [gql-query/ciz/QBR-0011-CIZ.graphql](https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/ciz/QBR-0011-CIZ.graphql)
- Opgehaald: 2026-12-22
