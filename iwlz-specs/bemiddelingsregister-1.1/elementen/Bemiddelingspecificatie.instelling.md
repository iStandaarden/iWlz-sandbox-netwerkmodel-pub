---
type: element
model: bemiddelingsregister-1.1
klasse: "[[Bemiddelingspecificatie]]"
attribuut: instelling
datatype: "[[LDT_iWlzAgbCode]]"
multipliciteit: "[0..1]"
sleutel: true
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-bemiddelingspecificatie-instelling/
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

# Bemiddelingspecificatie.instelling

Aanduiding van de instelling die de zorg levert of gaat leveren.

## Eigenschappen

- **Klasse:** [[Bemiddelingspecificatie]]
- **Datatype:** [[LDT_iWlzAgbCode]]
- **Multipliciteit:** [0..1]
- **Sleutel:** ja

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[BRG0025]] | BRG0025: De AGB-code in instelling in Bemiddelingspecificatie moet geldig zijn, volgens de iWlz-AGB-codelijst, op toewijzingIngangsdatum. |
| [[BRG0048]] | BRG0048: Als leveringsvorm in Bemiddelingspecificatie gevuld is met 2 (Persoonsgebonden budget (PGB)), dan instelling in Bemiddelingspecificatie leeg laten, anders instelling in Bemiddelingspecificatie verplicht vullen. |
| [[RS014]] | RS014: Maximale lengte 8 posities |
| [[RS036]] | RS036: Vullen met 8 cijfers. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-bemiddelingspecificatie-instelling/>
- Opgehaald: 2026-12-22
