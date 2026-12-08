---
type: element
model: indicatieregister-2
klasse: "[[WlzIndicatie]]"
attribuut: vervaldatum
datatype: "[[LDT_Datum]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-2/elementen/indicatieregister-wlzindicatie-vervaldatum/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - indicatieregister-2
  - element
productset-status: actief
---

# Wlz indicatie.vervaldatum

Datum waarop de rechtsgeldigheid van een indicatiebesluit vervalt als gevolg van de afgifte van een nieuw indicatiebesluit of het overlijden van de cliënt. De vervaldatum is de laatste dag waarop het indicatiebesluit nog geldig is.

## Eigenschappen

- **Klasse:** [[WlzIndicatie]]
- **Datatype:** [[LDT_Datum]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[IRG0030]] | IRG0030: Vervaldatum vullen met een datum die kleiner is dan einddatum WlzIndicatie. |
| [[IRI0009]] | IRI0009: Hoe wordt vervaldatum gevuld? |
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-2/elementen/indicatieregister-wlzindicatie-vervaldatum/>
- Opgehaald: 2026-10-23
