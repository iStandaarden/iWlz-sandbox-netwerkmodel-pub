---
type: element
model: bemiddelingsregister-1.1
klasse: "[[Bemiddeling]]"
attribuut: verantwoordelijkheidEinddatum
datatype: "[[LDT_Datum]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-bemiddeling-verantwoordelijkheideinddatum/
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

# Bemiddeling.verantwoordelijkheidEinddatum

Laatste datum waarop het zorgkantoor verantwoordelijk is voor het uitvoeren van de Wlz voor de cliënt. Een verantwoordelijkheid eindigt (uiterlijk) op de einddatum WlzIndicatie. Een verantwoordelijkheid eindigt eerder * als een indicatiebesluit vervalt (door de afgifte van een nieuw indicatiebesluit of door het overlijden van de client). De verantwoordelijkheid eindigt dan op de vervaldatum WlzIndicatie. * als er sprake is van dossieroverdracht als gevolg van verhuizing van de cliënt naar een andere zorgkantoorregio. De verantwoordelijkheid eindigt dan op de dag voorafgaand aan de overdrachtdatum

## Eigenschappen

- **Klasse:** [[Bemiddeling]]
- **Datatype:** [[LDT_Datum]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[BRG0020]] | BRG0020: VerantwoordelijkheidEinddatum vullen met een datum die groter is dan, of gelijk is aan verantwoordelijkheidIngangsdatum. |
| [[BRG0021]] | BRG0021: VerantwoordelijkheidEinddatum vullen met einddatum WlzIndicatie (leeg laten als er geen einddatum WlzIndicatie is), tenzij er voor de Bemiddeling een Overdracht is of de WlzIndicatie een vervaldatum heeft. |
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-bemiddeling-verantwoordelijkheideinddatum/>
- Opgehaald: 2026-12-22
