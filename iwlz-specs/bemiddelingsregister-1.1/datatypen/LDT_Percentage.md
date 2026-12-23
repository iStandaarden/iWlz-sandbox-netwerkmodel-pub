---
type: datatype
model: bemiddelingsregister-1.1
naam: LDT_Percentage
primitive: Integer
codelijst: null
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/datatypen/ldt_percentage/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - datatype
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# LDT_Percentage

Percentage in honderdste procenten. Bijvoorbeeld 9000 is negenduizend honderdste procent, is 90%.

## Eigenschappen

- **Primitive:** Integer

## Regels

| Regel | Titel |
|-------|-------|
| [[RS001]] | RS001: Minimale waarde 0 |
| [[RS004]] | RS004: Maximale waarde 99999 (5*9) |

## Wordt gebruikt in

- [[Bemiddelingspecificatie.percentage]] — Toegewezen deel van het budget dat geldt voor het betreffende zorgprofiel (zorgzwaartepakket) uitgedrukt in een percentage. Geeft de hoeveelheid zorg aan die deze aanbieder mag leveren als deel van het geheel.
- [[Bemiddelingspecificatie.pgbPercentage]] — Toegewezen deel van het budget dat geldt voor het betreffende zorgprofiel (zorgzwaartepakket) uitgedrukt in een percentage. Geeft aan welk deel van de zorg bekostigd mag worden vanuit het pgb.

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/datatypen/ldt_percentage/>
- Opgehaald: 2026-12-22
