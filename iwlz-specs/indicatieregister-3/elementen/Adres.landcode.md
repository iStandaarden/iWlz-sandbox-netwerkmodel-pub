---
type: element
model: indicatieregister-3
klasse: "[[Adres]]"
attribuut: landcode
datatype: "[[LDT_LandCode]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-adres-landcode/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - indicatieregister-3
  - element
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Adres.landcode

Identificatie van een (historisch/actueel) land of gebiedsdeel.

## Eigenschappen

- **Klasse:** [[Adres]]
- **Datatype:** [[LDT_LandCode]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[GGR0012]] | GGR0012: Als postcode gevuld is, dan land(code) verplicht vullen, anders land(code) leeg laten. |
| [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[RS009]] | RS009: Maximale lengte 2 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-adres-landcode/>
- Opgehaald: 2026-12-22
