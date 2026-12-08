---
type: element
model: leveringsregister-1
klasse: "[[Uitstelperiode]]"
attribuut: einddatum
datatype: "[[LDT_Datum]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-uitstelperiode-einddatum/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - leveringsregister-1
  - element
productset-status: actief
---

# Uitstelperiode.einddatum

Laatste datum van de periode van uitstel.

## Eigenschappen

- **Klasse:** [[Uitstelperiode]]
- **Datatype:** [[LDT_Datum]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[LRG0015]] | LRG0015: Einddatum in Uitstelperiode moet groter dan of gelijk zijn aan ingangsdatum in Uitstelperiode. |
| [[LRG0016]] | LRG0016: Einddatum in Uitstelperiode mag niet in de toekomst liggen, tenzij einddatum in Uitstelperiode gelijk is aan toewijzingIngangsdatum in Bemiddelingspecificatie. |
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-uitstelperiode-einddatum/>
- Opgehaald: 2026-10-23
