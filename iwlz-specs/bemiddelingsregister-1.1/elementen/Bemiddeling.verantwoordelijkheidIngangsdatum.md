---
type: element
model: bemiddelingsregister-1.1
klasse: "[[Bemiddeling]]"
attribuut: verantwoordelijkheidIngangsdatum
datatype: "[[LDT_Datum]]"
multipliciteit: "1"
sleutel: true
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-bemiddeling-verantwoordelijkheidingangsdatum/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - element
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Bemiddeling.verantwoordelijkheidIngangsdatum

Eerste datum waarop het zorgkantoor verantwoordelijk is voor het uitvoeren van de Wlz voor de cliënt. * Bij de afgifte van een nieuw indicatiebesluit is dat de afgiftedatum WlzIndicatie. * Bij dossieroverdracht vanuit een ander zorgkantoor is dat de overdrachtdatum.

## Eigenschappen

- **Klasse:** [[Bemiddeling]]
- **Datatype:** [[LDT_Datum]]
- **Multipliciteit:** 1
- **Sleutel:** ja

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[BRG0019]] | BRG0019: VerantwoordelijkheidIngangsdatum vullen met afgiftedatum WlzIndicatie, tenzij de Bemiddeling is ontstaan na dossieroverdracht vanuit een ander zorgkantoor, dan verantwoordelijkheidIngangsdatum vullen met overdrachtdatum uit die Overdracht. |
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-bemiddeling-verantwoordelijkheidingangsdatum/>
- Opgehaald: 2026-12-22
