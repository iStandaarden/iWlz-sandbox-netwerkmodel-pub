---
type: klasse
model: indicatieregister-3
naam: Wzd
aantal-attributen: 5
sleutel-attributen:
  - wzdID
  - wlzIndicatieID
  - wzdVerklaring
  - ingangsdatum
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/wzd/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - indicatieregister-3
  - klasse
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Wzd

n.v.t

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Wzd.wzdID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Wzd. |
| [[Wzd.wlzIndicatieID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit WlzIndicatie. |
| [[Wzd.wzdVerklaring]] | [[LDT_WzdVerklaring]] | 1 | ja | Aanduiding verklaring Wet Zorg en Dwang |
| [[Wzd.ingangsdatum]] | [[LDT_Datum]] | 1 | ja | De datum die aangeeft vanaf welke datum de artikel 21-verklaring rechtsgeldig is |
| [[Wzd.einddatum]] | [[LDT_Datum]] | [0..1] |  | De datum die aangeeft tot en met welke datum de artikel 21-verklaring rechtsgeldig is. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Wzd | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Wzd.einddatum]] | [[GGR0013]] | GGR0013: Einddatum vullen met een datum die groter is dan, of gelijk is aan ingangsdatum. |
| [[Wzd.einddatum]] | [[IRG0008]] | IRG0008: Als wzdVerklaring gevuld is met 1 (Opname op basis van artikel 21 is aan de orde), dan ingangsdatum en/of einddatum verplicht vullen, anders ingangsdatum en einddatum leeg laten. |
| [[Wzd.ingangsdatum]] | [[IRG0008]] | IRG0008: Als wzdVerklaring gevuld is met 1 (Opname op basis van artikel 21 is aan de orde), dan ingangsdatum en/of einddatum verplicht vullen, anders ingangsdatum en einddatum leeg laten. |
| [[Wzd.wzdVerklaring]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_WzdVerklaring]] | [[RS008]] | RS008: Maximale lengte 1 positie |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/wzd/>
- Opgehaald: 2026-12-22
