---
type: element
model: leveringsregister-1
klasse: "[[Leveringperiode]]"
attribuut: einddatum
datatype: "[[LDT_Datum]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-leveringperiode-einddatum/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - leveringsregister-1
  - element
productset-status: actief
---

# Leveringperiode.einddatum

Laatste datum waarop de toegewezen zorg of ondersteuning geleverd is.

## Eigenschappen

- **Klasse:** [[Leveringperiode]]
- **Datatype:** [[LDT_Datum]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[LRG0007]] | LRG0007: Einddatum in Leveringperiode moet groter dan of gelijk zijn aan ingangsdatum in Leveringperiode. |
| [[LRG0008]] | LRG0008: Einddatum in Leveringperiode mag niet in de toekomst liggen. |
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-leveringperiode-einddatum/>
- Opgehaald: 2026-10-23
