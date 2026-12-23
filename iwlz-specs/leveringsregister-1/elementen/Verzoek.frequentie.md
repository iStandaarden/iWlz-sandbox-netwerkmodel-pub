---
type: element
model: leveringsregister-1
klasse: "[[Verzoek]]"
attribuut: frequentie
datatype: "[[LDT_Frequentie]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-verzoek-frequentie/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - element
productset-status: actief
---

# Verzoek.frequentie

Aanduiding van de regelmaat waarmee de gevraagde zorg of ondersteuning geleverd moet worden.

## Eigenschappen

- **Klasse:** [[Verzoek]]
- **Datatype:** [[LDT_Frequentie]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[LRG0033]] | LRG0033: Frequentie in Verzoek moet gevuld zijn als eenheid in Verzoek gevuld is, anders moet frequentie in Verzoek leeg zijn. |
| [[LRG0034]] | LRG0034: Frequentie in Verzoek moet de waarde 'P1W' (Per week) hebben als eenheid in Verzoek de waarde '14' (Etmaal) heeft. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-verzoek-frequentie/>
- Opgehaald: 2026-12-22
