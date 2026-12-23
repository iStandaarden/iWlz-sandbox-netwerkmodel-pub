---
type: klasse
model: bemiddelingsregister-1.1
naam: Regiehouder
aantal-attributen: 6
sleutel-attributen:
  - regiehouderID
  - bemiddelingID
  - instelling
  - regierol
  - ingangsdatum
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/regiehouder/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - klasse
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Regiehouder

De instelling die bepaalde verantwoordelijkheid heeft richting de cliënt of patiënt, overeenkomstig de geselecteerde regierol.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Regiehouder.regiehouderID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Regiehouder. |
| [[Regiehouder.bemiddelingID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Bemiddeling. |
| [[Regiehouder.instelling]] | [[LDT_iWlzAgbCode]] | 1 | ja | Aanduiding van de instelling die de geselecteerde regierol heeft. |
| [[Regiehouder.regierol]] | [[LDT_Regierol]] | 1 | ja | De aan de instelling toegekende regierol |
| [[Regiehouder.ingangsdatum]] | [[LDT_Datum]] | 1 | ja | Eerste datum waarop de instelling de geselecteerde regierol heeft. |
| [[Regiehouder.einddatum]] | [[LDT_Datum]] | [0..1] |  | Laatste datum waarop de instelling de geselecteerde regierol heeft. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Regiehouder | [[BRG0036]] | BRG0036: Gedurende iedere aaneengesloten periode waarin er een Bemiddelingspecificatie is met leveringsvorm 4 (Verblijf), 5 (VPT) of 8 (DTV), moet er (vanaf kleinste toewijzingIngangsdatum t/m grootste toewijzingEinddatum) een regierol dossierhouder zijn. |
| Regiehouder | [[BRG0037]] | BRG0037: Geldigheidsperiodes van Regiehouders met regierol dossierhouder mogen elkaar een (1) dag overlappen. |
| Regiehouder | [[BRG0040]] | BRG0040: Gedurende iedere aaneengesloten periode waarin er een Bemiddelingspecificatie is met leveringsvorm 7 (MPT), moet er (vanaf kleinste toewijzingIngangsdatum t/m grootste toewijzingEinddatum) een Regiehouder met regierol coordinator zorg thuis zijn. |
| Regiehouder | [[BRG0041]] | BRG0041: Geldigheidsperiodes van Regiehouders met regierol coordinator zorg thuis mogen elkaar een (1) dag overlappen. |
| Regiehouder | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Regiehouder.einddatum]] | [[GGR0013]] | GGR0013: Einddatum vullen met een datum die groter is dan, of gelijk is aan ingangsdatum. |
| [[Regiehouder.instelling]] | [[BRG0035]] | BRG0035: De AGB-code in instelling in Regiehouder moet geldig zijn, volgens de iWlz-AGB-codelijst, op ingangsdatum in Regiehouder. |
| [[Regiehouder.regierol]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_iWlzAgbCode]] | [[RS014]] | RS014: Maximale lengte 8 posities |
| [[LDT_iWlzAgbCode]] | [[RS036]] | RS036: Vullen met 8 cijfers. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Regierol]] | [[RS010]] | RS010: Maximale lengte 3 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/regiehouder/>
- Opgehaald: 2026-12-22
