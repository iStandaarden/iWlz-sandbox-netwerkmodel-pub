---
type: element
model: leveringsregister-1
klasse: "[[Leveringperiode]]"
attribuut: aanbiederBestemming
datatype: "[[LDT_AgbCode]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-leveringperiode-aanbiederbestemming/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - leveringsregister-1
  - element
productset-status: actief
---

# Leveringperiode.aanbiederBestemming

Aanduiding van de aanbieder van wie de cliënt de zorg of ondersteuning gaat ontvangen.

## Eigenschappen

- **Klasse:** [[Leveringperiode]]
- **Datatype:** [[LDT_AgbCode]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[LRG0009]] | LRG0009: AanbiederBestemming in Leveringperiode moet gevuld zijn als beeindigingReden in Leveringperiode de waarde '17' (Overplaatsing) heeft, anders moet aanbiederBestemming in Leveringperiode leeg zijn. |
| [[LRG0010]] | LRG0010: De AGB-code in aanbiederBestemming in Leveringperiode moet geldig zijn, volgens de iWlz-AGB-codelijst, op einddatum in Leveringperiode. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-leveringperiode-aanbiederbestemming/>
- Opgehaald: 2026-10-23
