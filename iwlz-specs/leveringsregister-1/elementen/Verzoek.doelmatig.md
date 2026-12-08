---
type: element
model: leveringsregister-1
klasse: "[[Verzoek]]"
attribuut: doelmatig
datatype: "[[LDT_JaNee]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-verzoek-doelmatig/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - leveringsregister-1
  - element
productset-status: actief
---

# Verzoek.doelmatig

Aanduiding die aangeeft of het verzoek binnen het toegestane budget past.

## Eigenschappen

- **Klasse:** [[Verzoek]]
- **Datatype:** [[LDT_JaNee]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[LRG0035]] | LRG0035: Doelmatig in Verzoek moet gevuld zijn als leveringsvorm in Verzoek de waarde '7' (Modulair Pakket Thuis (MPT)) of '8' (Deeltijdverblijf (DTV)) heeft, anders moet doelmatig in Verzoek leeg zijn. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-verzoek-doelmatig/>
- Opgehaald: 2026-10-23
