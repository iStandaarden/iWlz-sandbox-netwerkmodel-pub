---
type: element
model: indicatieregister-3
klasse: "[[GeindiceerdZorgzwaartepakket]]"
attribuut: einddatum
datatype: "[[LDT_Datum]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-geindiceerdzorgzwaartepakket-einddatum/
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

# Geindiceerd zorgzwaartepakket.einddatum

De datum die aangeeft tot en met welke datum de geïndiceerde zorgeenheid rechtsgeldig is.

## Eigenschappen

- **Klasse:** [[GeindiceerdZorgzwaartepakket]]
- **Datatype:** [[LDT_Datum]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[GGR0013]] | GGR0013: Einddatum vullen met een datum die groter is dan, of gelijk is aan ingangsdatum. |
| [[IRG0024]] | IRG0024: De grootste einddatum in GeindiceerdZorgzwaartepakket moet gelijk zijn aan einddatum in WlzIndicatie. |
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-geindiceerdzorgzwaartepakket-einddatum/>
- Opgehaald: 2026-12-22
