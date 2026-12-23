---
type: element
model: bemiddelingsregister-1.1
klasse: "[[Client]]"
attribuut: huisarts
datatype: "[[LDT_AgbCode]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-client-huisarts/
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

# Client.huisarts

Aanduiding van de huisarts van de cliënt.

## Eigenschappen

- **Klasse:** [[Client]]
- **Datatype:** [[LDT_AgbCode]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[GGR0002]] | GGR0002: De eerste twee posities van huisarts vullen met 01 (Huisartsen). |
| [[RS014]] | RS014: Maximale lengte 8 posities |
| [[RS036]] | RS036: Vullen met 8 cijfers. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-client-huisarts/>
- Opgehaald: 2026-12-22
