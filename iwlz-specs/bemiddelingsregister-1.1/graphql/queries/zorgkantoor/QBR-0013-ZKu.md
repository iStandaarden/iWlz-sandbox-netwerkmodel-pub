---
code: QBR-0013-ZKu
type: graphql-query
model: bemiddelingsregister-1.1
actor: Zorgkantoor
operatie: query
operatie-naam: Regiehouder
bron-url: https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/zorgkantoor/QBR-0013-ZKu.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - graphql-query
  - zorgkantoor
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# QBR-0013-ZKu

## Beschrijving

QBR-0013-ZKu.graphql
Query voor uitvoerend Zorgkantoor op Bemiddelingsregister
Verplichte input:
- regiehouderID = te raadplegen regiehouder
- uzovi = uitvoerend Zorgkantoor
- bemiddelingspecificatieID = bemiddelingspecificatieID uit notificatie

## Eigenschappen

- **Actor:** Zorgkantoor
- **Operatie:** `query Regiehouder`

## Query

```graphql
# QBR-0013-ZKu.graphql
# Query voor uitvoerend Zorgkantoor op Bemiddelingsregister
# Verplichte input:
#   - regiehouderID = te raadplegen regiehouder
#   - uzovi = uitvoerend Zorgkantoor
#   - bemiddelingspecificatieID = bemiddelingspecificatieID uit notificatie

query Regiehouder(
  $regiehouderID: UUID!             # uit notificatie
  $uzovi: String!                   # eigen uzovi van uitvoerend Zorgkantoor
  $bemiddelingspecificatieID: UUID! # uit notificatie
) {
  regiehouder(where: { regiehouderID: { eq: $regiehouderID } }) {
    regiehouderID
    instelling
    ingangsdatum
    einddatum
    regierol
    bemiddeling {
      # meer gegevens bemiddeling toegestaan
      bemiddelingID
      bemiddelingspecificatie(
        where: {
          and: [
            { bemiddelingspecificatieID: { eq: $bemiddelingspecificatieID } }
            { uitvoerendZorgkantoor: { eq: $uzovi } }
          ]
        }
      ) {
        # meer gegevens deze bemiddelingspecificatie toegestaan
        toewijzingIngangsdatum
        toewijzingEinddatum
        vaststellingMoment
      }
      client {
        # meer gegevens deze client toegestaan
        bsn
      }
    }
    # Overige gegevens NIET toegestaan met deze query
  }
}
```

## Bron

- Canoniek: [gql-query/zorgkantoor/QBR-0013-ZKu.graphql](https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/zorgkantoor/QBR-0013-ZKu.graphql)
- Opgehaald: 2026-12-22
