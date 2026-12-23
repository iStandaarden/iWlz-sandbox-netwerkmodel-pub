---
type: element
model: indicatieregister-3
klasse: "[[Client]]"
attribuut: huisarts
datatype: "[[LDT_AgbCode]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-client-huisarts/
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

# Client.huisarts

Gecodeerde aanduiding van de huisarts van de cliënt, opgebouwd uit zorgverlenerssoort gevolgd door een uniek zorgverlenersnummer.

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

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-client-huisarts/>
- Opgehaald: 2026-12-22
