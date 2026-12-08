---
type: element
model: indicatieregister-3
klasse: "[[Adres]]"
attribuut: huisnummer
datatype: "[[LDT_Huisnummer]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-adres-huisnummer/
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

# Adres.huisnummer

De numerieke aanduiding zoals de gemeente die aan het object heeft toegekend.

## Eigenschappen

- **Klasse:** [[Adres]]
- **Datatype:** [[LDT_Huisnummer]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[GGR0015]] | GGR0015: Als land(code) gevuld is met NL (Nederland), dan huisnummer verplicht vullen. |
| [[RS001]] | RS001: Minimale waarde 0 |
| [[RS004]] | RS004: Maximale waarde 99999 (5*9) |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-adres-huisnummer/>
- Opgehaald: 2026-10-23
