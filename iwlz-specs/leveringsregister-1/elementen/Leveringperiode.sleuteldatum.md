---
type: element
model: leveringsregister-1
klasse: "[[Leveringperiode]]"
attribuut: sleuteldatum
datatype: "[[LDT_Datum]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-leveringperiode-sleuteldatum/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - element
productset-status: actief
---

# Leveringperiode.sleuteldatum

Datum waarop de cliënt de sleutel van de toekomstige kamer ontvangt.

## Eigenschappen

- **Klasse:** [[Leveringperiode]]
- **Datatype:** [[LDT_Datum]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[LRG0004]] | LRG0004: Sleuteldatum in Leveringperiode mag alleen gevuld zijn als leveringsvorm in Bemiddelingspecificatie de waarde ' 4' (Verblijf) heeft. |
| [[LRG0005]] | LRG0005: Sleuteldatum in Leveringperiode moet groter dan of gelijk zijn aan toewijzingIngangsdatum in Bemiddelingspecificatie. |
| [[LRG0006]] | LRG0006: Sleuteldatum in Leveringperiode moet kleiner zijn dan ingangsdatum in Leveringperiode. |
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/elementen/leveringsregister-leveringperiode-sleuteldatum/>
- Opgehaald: 2026-12-22
