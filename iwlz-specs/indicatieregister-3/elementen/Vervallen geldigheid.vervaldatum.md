---
type: element
model: indicatieregister-3
klasse: "[[VervallenGeldigheid]]"
attribuut: vervaldatum
datatype: "[[LDT_Datum]]"
multipliciteit: "1"
sleutel: true
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-vervallengeldigheid-vervaldatum/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - indicatieregister-3
  - element
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-10-23.

# Vervallen geldigheid.vervaldatum

Datum waarop de rechtsgeldigheid van een indicatiebesluit vervalt als gevolg van de afgifte van een nieuw indicatiebesluit of het overlijden van de cliënt. De vervaldatum is de laatste dag waarop het indicatiebesluit nog geldig is.

## Eigenschappen

- **Klasse:** [[VervallenGeldigheid]]
- **Datatype:** [[LDT_Datum]]
- **Multipliciteit:** 1
- **Sleutel:** ja

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[IRG0030]] | IRG0030: Vervaldatum vullen met een datum die kleiner is dan einddatum WlzIndicatie. |
| [[IRG0031]] | IRG0031: Vervaldatum vullen met een datum die kleiner is dan de eerder vastgelegde vervaldatum(s). |
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-vervallengeldigheid-vervaldatum/>
- Opgehaald: 2026-10-23
