---
type: klasse
model: leveringsregister-1
naam: Behandelingperiode
aantal-attributen: 4
sleutel-attributen:
  - behandelingperiodeID
  - leveringperiodeID
  - ingangsdatum
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/behandelingperiode/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - leveringsregister-1
  - klasse
productset-status: actief
---

# Behandelingperiode

Periode waarin behandeling wordt geleverd door de aanbieder waarbij de cliënt is opgenomen.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Behandelingperiode.behandelingperiodeID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Behandelingperiode. |
| [[Behandelingperiode.leveringperiodeID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Leveringperiode. |
| [[Behandelingperiode.ingangsdatum]] | [[LDT_Datum]] | 1 | ja | Eerste datum van de periode van behandeling. |
| [[Behandelingperiode.einddatum]] | [[LDT_Datum]] | [0..1] |  | Laatste datum van de periode van behandeling. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Behandelingperiode | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| Behandelingperiode | [[LRG0021]] | LRG0021: Een Leveringperiode mag alleen een of meer Behandelingperiodes bevatten als leveringsvorm in Bemiddelingspecificatie de waarde '4' (Verblijf) heeft en opname in Bemiddelingspecificatie de waarde '1' (Ja) heeft. |
| Behandelingperiode | [[LRG0022]] | LRG0022: De Behandelingperiode moet binnen de Leveringperiode vallen. |
| Behandelingperiode | [[LRI0002]] | LRI0002: Wanneer en hoe moet een Behandelingperiode geregistreerd worden in het Leveringsregister? |
| [[Behandelingperiode.einddatum]] | [[LRG0023]] | LRG0023: Einddatum in Behandelingperiode moet groter dan of gelijk zijn aan ingangsdatum in Behandelingperiode. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/behandelingperiode/>
- Opgehaald: 2026-10-23
