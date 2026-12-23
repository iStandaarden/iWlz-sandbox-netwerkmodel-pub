---
type: element
model: bemiddelingsregister-1.1
klasse: "[[Bemiddelingspecificatie]]"
attribuut: opname
datatype: "[[LDT_JaNee]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-bemiddelingspecificatie-opname/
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

# Bemiddelingspecificatie.opname

Aanduiding die aangeeft of de cliënt wel of niet wordt opgenomen bij deze instelling.

## Eigenschappen

- **Klasse:** [[Bemiddelingspecificatie]]
- **Datatype:** [[LDT_JaNee]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[BRG0029]] | BRG0029: Als leveringsvorm gevuld is met 4 (Verblijf) of 8 (DTV), dan opname verplicht vullen, anders opname leeg laten. |
| [[BRG0030]] | BRG0030: Als soortToewijzing gevuld is met 5 (Administratief), dan opname vullen met 1 (Ja) of opname leeg laten. |
| [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[RS008]] | RS008: Maximale lengte 1 positie |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-bemiddelingspecificatie-opname/>
- Opgehaald: 2026-12-22
