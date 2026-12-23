---
code: QBR-0007-ZKn
type: graphql-query
model: bemiddelingsregister-1.1
actor: Zorgkantoor
operatie: query
operatie-naam: Overdracht
bron-url: https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/zorgkantoor/QBR-0007-ZKn.graphql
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

# QBR-0007-ZKn

## Beschrijving

QBR-0007-ZKn.graphql
Query voor nieuw verantwoordelijk Zorgkantoor op Bemiddelingsregister
Verplichte input:
- overdrachtID = te raadplegen overdracht
- eigen uzovicode nieuw verantwoordelijke zorgkantoor

## Eigenschappen

- **Actor:** Zorgkantoor
- **Operatie:** `query Overdracht`

## Query

```graphql
# QBR-0007-ZKn.graphql
# Query voor nieuw verantwoordelijk Zorgkantoor op Bemiddelingsregister
# Verplichte input:
#   - overdrachtID = te raadplegen overdracht
#   - eigen uzovicode nieuw verantwoordelijke zorgkantoor

query Overdracht($overdrachtID: UUID!, $verantwoordelijkZorgkantoor: String!) {
  overdracht(
    where: {
      overdrachtID: { eq:  $overdrachtID }
      verantwoordelijkZorgkantoor: { eq: $verantwoordelijkZorgkantoor }
    }
  ) {
    overdrachtID
    verantwoordelijkZorgkantoor
    overdrachtDatum
    verhuisDatum
    vaststellingMoment
    bemiddeling {
      bemiddelingID
      wlzIndicatieID
      verantwoordelijkZorgkantoor
      verantwoordelijkheidIngangsdatum
      verantwoordelijkheidEinddatum
      client {
        clientID
        bsn
        leefeenheid
        huisarts
        communicatievorm
        taal
      }
    }
    overdrachtspecificatie {
      overdrachtspecificatieID
      leveringsstatus
      leveringsstatusClassificatie
      oorspronkelijkeToewijzingEinddatum
      bemiddelingspecificatie {
        bemiddelingspecificatieID
        leveringsvorm
        zzpCode
        toewijzingIngangsdatum
        toewijzingEinddatum
        instelling
        uitvoerendZorgkantoor
        vaststellingMoment
        percentage
        opname
        redenIntrekking
        etmalen
        instellingBestemming
        soortToewijzing
      }
    }
   # overige entiteiten mogen zonder overdachtdatum niet geraadpleegd worden
  }
}
```

## Bron

- Canoniek: [gql-query/zorgkantoor/QBR-0007-ZKn.graphql](https://github.com/iStandaarden/iWlz-bemiddeling/blob/Bemiddelingsregister-1_1/v1.0.1/gql-query/zorgkantoor/QBR-0007-ZKn.graphql)
- Opgehaald: 2026-12-22
