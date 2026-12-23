---
type: element
model: bemiddelingsregister-1.1
klasse: "[[Contactgegevens]]"
attribuut: huisnummer
datatype: "[[LDT_Huisnummer]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-contactgegevens-huisnummer/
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

# Contactgegevens.huisnummer

Nummer van het huis in de straat.

## Eigenschappen

- **Klasse:** [[Contactgegevens]]
- **Datatype:** [[LDT_Huisnummer]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[GGR0015]] | GGR0015: Als land(code) gevuld is met NL (Nederland), dan huisnummer verplicht vullen. |
| [[RS001]] | RS001: Minimale waarde 0 |
| [[RS004]] | RS004: Maximale waarde 99999 (5*9) |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-contactgegevens-huisnummer/>
- Opgehaald: 2026-12-22
