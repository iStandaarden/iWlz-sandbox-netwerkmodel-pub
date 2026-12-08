---
type: element
model: indicatieregister-3
klasse: "[[Client]]"
attribuut: bsn
datatype: "[[LDT_BurgerServicenummer]]"
multipliciteit: "1"
sleutel: true
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-client-bsn/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - indicatieregister-3
  - element
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-10-23.

# Client.bsn

Een door de overheid toegekend identificerend nummer in het kader van het vereenvoudigen van het contact tussen overheid en burgers en het verminderen van de administratieve lasten.

## Eigenschappen

- **Klasse:** [[Client]]
- **Datatype:** [[LDT_BurgerServicenummer]]
- **Multipliciteit:** 1
- **Sleutel:** ja

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[GGR0001]] | GGR0001: Bsn vullen met een nummer dat voldoet aan de 11-proef. |
| [[RS015]] | RS015: Maximale lengte 9 posities |
| [[RS037]] | RS037: Vullen met 9 cijfers. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-client-bsn/>
- Opgehaald: 2026-10-23
