---
type: datatype
model: indicatieregister-3
naam: LDT_AgbCode
primitive: String
codelijst: null
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/datatypen/ldt_agbcode/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - indicatieregister-3
  - datatype
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-10-23.

# LDT_AgbCode

Identificerende code van een instelling of aanbieder van zorg of ondersteuning (zie https://www.agbcode.nl).

## Eigenschappen

- **Primitive:** String

## Regels

| Regel | Titel |
|-------|-------|
| [[RS014]] | RS014: Maximale lengte 8 posities |
| [[RS036]] | RS036: Vullen met 8 cijfers. |

## Wordt gebruikt in

- [[Client.huisarts]] — Gecodeerde aanduiding van de huisarts van de cliënt, opgebouwd uit zorgverlenerssoort gevolgd door een uniek zorgverlenersnummer.

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/datatypen/ldt_agbcode/>
- Opgehaald: 2026-10-23
