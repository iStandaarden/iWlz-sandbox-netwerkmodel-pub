---
type: element
model: bemiddelingsregister-1.1
klasse: "[[Client]]"
attribuut: bsn
datatype: "[[LDT_BurgerServicenummer]]"
multipliciteit: "1"
sleutel: true
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-client-bsn/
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

# Client.bsn

Burgerservicenummer van de cliënt.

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

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-client-bsn/>
- Opgehaald: 2026-12-22
