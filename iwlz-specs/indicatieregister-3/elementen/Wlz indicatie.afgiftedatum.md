---
type: element
model: indicatieregister-3
klasse: "[[WlzIndicatie]]"
attribuut: afgiftedatum
datatype: "[[LDT_Datum]]"
multipliciteit: "1"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-wlzindicatie-afgiftedatum/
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

# Wlz indicatie.afgiftedatum

De datum waarop het indicatiebesluit is afgegeven.

## Eigenschappen

- **Klasse:** [[WlzIndicatie]]
- **Datatype:** [[LDT_Datum]]
- **Multipliciteit:** 1

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[IRG0025]] | IRG0025: Als afgiftedatum groter of gelijk is aan 1 januari 2023 dan moet de kleinste ingangsdatum in GeindiceerdZorgzwaartepakket gelijk zijn aan ingangsdatum in WlzIndicatie. |
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-wlzindicatie-afgiftedatum/>
- Opgehaald: 2026-10-23
