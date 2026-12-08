---
type: element
model: leveringsregister-1
klasse: "[[VerzoekAanbieder]]"
attribuut: opname
datatype: "[[LDT_JaNee]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-verzoekaanbieder-opname/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - leveringsregister-1
  - element
productset-status: actief
---

# Verzoek aanbieder.opname

Aanduiding of de cliënt wel of niet wordt opgenomen bij de aanbieder.

## Eigenschappen

- **Klasse:** [[VerzoekAanbieder]]
- **Datatype:** [[LDT_JaNee]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[LRG0042]] | LRG0042: Opname in VerzoekAanbieder moet gevuld zijn als leveringsvorm in Verzoek de waarde '4' (Verblijf) of de waarde '8' (deeltijdverblijf (DTV)) heeft, anders moet opname in VerzoekAanbieder leeg zijn. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-verzoekaanbieder-opname/>
- Opgehaald: 2026-10-23
