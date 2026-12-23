---
type: element
model: bemiddelingsregister-1.1
klasse: "[[Contactgegevens]]"
attribuut: land
datatype: "[[LDT_LandCode]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-contactgegevens-land/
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

# Contactgegevens.land

Aanduiding van het land dat bij het adres hoort.

## Eigenschappen

- **Klasse:** [[Contactgegevens]]
- **Datatype:** [[LDT_LandCode]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[GGR0012]] | GGR0012: Als postcode gevuld is, dan land(code) verplicht vullen, anders land(code) leeg laten. |
| [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[RS009]] | RS009: Maximale lengte 2 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-contactgegevens-land/>
- Opgehaald: 2026-12-22
