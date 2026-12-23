---
code: QBR-0009-ZAr
type: graphql-query
model: bemiddelingsregister-1
actor: Zorgaanbieder
operatie: query
operatie-naam: Regiehouder
bron-url: https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1/v1.3.1/gql-query/zorgaanbieder/QBR-0009-ZAr.graphql
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1
  - graphql-query
  - zorgaanbieder
productset-status: actief
---

# QBR-0009-ZAr

## Beschrijving

QBR-0009-ZAr.graphql
Query voor Zorgaanbieder op Bemiddelingsregister
Verplichte input:
- regiehouderID = te raadplegen Regiehouder
- agbcode instelling = eigen agbcode raadpleger

## Eigenschappen

- **Actor:** Zorgaanbieder
- **Operatie:** `query Regiehouder`

## Query

```graphql
# QBR-0009-ZAr.graphql
# Query voor Zorgaanbieder op Bemiddelingsregister
# Verplichte input:
#   - regiehouderID = te raadplegen Regiehouder
#   - agbcode instelling = eigen agbcode raadpleger

query Regiehouder(
  $regiehouderID: UUID!
  $instelling: String!
) {
  regiehouder(
    where: {
      regiehouderID: { eq: $regiehouderID }
      instelling: { eq: $instelling }
    }
  ) {
    regiehouderID
    instelling
    ingangsdatum
    einddatum
    regierol
    bemiddeling {
      bemiddelingID
      wlzIndicatieID
      verantwoordelijkZorgkantoor
      verantwoordelijkheidIngangsdatum
      verantwoordelijkheidEinddatum
      # Sub entiteiten van de bemiddeling mag je niet ophalen zonder datumfilter - zie QBR-0002-ZA.graphql
      client {
        bsn
        clientID
        taal
        communicatievorm
        huisarts
        leefeenheid
        # Sub entiteiten van de client mag je niet ophalen zonder datumfilter - zie QBR-0002-ZA.graphql
      }
    }
  }
}
```

## Bron

- Canoniek: [gql-query/zorgaanbieder/QBR-0009-ZAr.graphql](https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1/v1.3.1/gql-query/zorgaanbieder/QBR-0009-ZAr.graphql)
- Opgehaald: 2026-12-22
