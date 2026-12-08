---
type: element
model: leveringsregister-1
klasse: "[[Afstel]]"
attribuut: aanbiederBestemming
datatype: "[[LDT_AgbCode]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-afstel-aanbiederbestemming/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - leveringsregister-1
  - element
productset-status: actief
---

# Afstel.aanbiederBestemming

Aanduiding van de aanbieder van wie de cliënt de zorg of ondersteuning gaat ontvangen.

## Eigenschappen

- **Klasse:** [[Afstel]]
- **Datatype:** [[LDT_AgbCode]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[LRG0019]] | LRG0019: AanbiederBestemming in Afstel moet gevuld zijn als reden in Afstel de waarde '21' (Overdracht toewijzing) heeft, anders moet aanbiederBestemming in Afstel leeg zijn. |
| [[LRG0020]] | LRG0020: De AGB-code in aanbiederBestemming in Afstel moet geldig zijn, volgens de iWlz-AGB-codelijst, op afsteldatum in Afstel. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-afstel-aanbiederbestemming/>
- Opgehaald: 2026-10-23
