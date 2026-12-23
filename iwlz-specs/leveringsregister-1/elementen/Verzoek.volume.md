---
type: element
model: leveringsregister-1
klasse: "[[Verzoek]]"
attribuut: volume
datatype: "[[LDT_Volume]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-verzoek-volume/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - element
productset-status: actief
---

# Verzoek.volume

Aanduiding van de hoeveelheid gevraagde zorg of ondersteuning.

## Eigenschappen

- **Klasse:** [[Verzoek]]
- **Datatype:** [[LDT_Volume]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[LRG0030]] | LRG0030: Volume in Verzoek moet gevuld zijn als eenheid in Verzoek gevuld is, anders moet volume in Verzoek leeg zijn. |
| [[LRG0031]] | LRG0031: Volume in Verzoek moet de waarde '3.5' of '4.0' of '4.5' hebben als eenheid in Verzoek de waarde '14' (Etmaal) heeft. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-verzoek-volume/>
- Opgehaald: 2026-12-22
