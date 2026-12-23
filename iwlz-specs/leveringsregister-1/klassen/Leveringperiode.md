---
type: klasse
model: leveringsregister-1
naam: Leveringperiode
aantal-attributen: 8
sleutel-attributen:
  - leveringperiodeID
  - leveringID
  - ingangsdatum
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/leveringperiode/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - klasse
productset-status: actief
---

# Leveringperiode

Periode waarin de toegewezen zorg of ondersteuning geleverd wordt aan de cliënt.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Leveringperiode.leveringperiodeID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Leveringperiode. |
| [[Leveringperiode.leveringID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Levering. |
| [[Leveringperiode.ingangsdatum]] | [[LDT_Datum]] | 1 | ja | Eerste datum waarop de toegewezen zorg of ondersteuning geleverd is. |
| [[Leveringperiode.vaststellingMoment]] | [[LDT_DatumTijd]] | 1 |  | Datum en tijdstip waarop de aanbieder de nieuwe of gewijzigde periode van levering van zorg of ondersteuning heeft vastgesteld. |
| [[Leveringperiode.sleuteldatum]] | [[LDT_Datum]] | [0..1] |  | Datum waarop de cliënt de sleutel van de toekomstige kamer ontvangt. |
| [[Leveringperiode.einddatum]] | [[LDT_Datum]] | [0..1] |  | Laatste datum waarop de toegewezen zorg of ondersteuning geleverd is. |
| [[Leveringperiode.beeindigingReden]] | [[LDT_RedenBeeindigingLevering]] | [0..1] |  | Aanduiding van de reden van beëindiging van de levering van zorg of ondersteuning. |
| [[Leveringperiode.aanbiederBestemming]] | [[LDT_AgbCode]] | [0..1] |  | Aanduiding van de aanbieder van wie de cliënt de zorg of ondersteuning gaat ontvangen. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Leveringperiode | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Leveringperiode.aanbiederBestemming]] | [[LRG0009]] | LRG0009: AanbiederBestemming in Leveringperiode moet gevuld zijn als beeindigingReden in Leveringperiode de waarde '17' (Overplaatsing) heeft, anders moet aanbiederBestemming in Leveringperiode leeg zijn. |
| [[Leveringperiode.aanbiederBestemming]] | [[LRG0010]] | LRG0010: De AGB-code in aanbiederBestemming in Leveringperiode moet geldig zijn, volgens de iWlz-AGB-codelijst, op einddatum in Leveringperiode. |
| [[Leveringperiode.beeindigingReden]] | [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[Leveringperiode.beeindigingReden]] | [[LRG0043]] | LRG0043: BeeindigingReden in Leveringperiode moet gevuld zijn als einddatum in Leveringperiode gevuld is, anders moet beeindigingReden in Leveringperiode leeg zijn. |
| [[Leveringperiode.beeindigingReden]] | [[LRI0006]] | LRI0006: Welke reden moet gebruikt worden in Leveringperiode om aan te geven dat de levering van zorg of ondersteuning is beëindigd? |
| [[Leveringperiode.einddatum]] | [[LRG0007]] | LRG0007: Einddatum in Leveringperiode moet groter dan of gelijk zijn aan ingangsdatum in Leveringperiode. |
| [[Leveringperiode.einddatum]] | [[LRG0008]] | LRG0008: Einddatum in Leveringperiode mag niet in de toekomst liggen. |
| [[Leveringperiode.ingangsdatum]] | [[LRG0003]] | LRG0003: Ingangsdatum in Leveringperiode mag niet in de toekomst liggen. |
| [[Leveringperiode.sleuteldatum]] | [[LRG0004]] | LRG0004: Sleuteldatum in Leveringperiode mag alleen gevuld zijn als leveringsvorm in Bemiddelingspecificatie de waarde ' 4' (Verblijf) heeft. |
| [[Leveringperiode.sleuteldatum]] | [[LRG0005]] | LRG0005: Sleuteldatum in Leveringperiode moet groter dan of gelijk zijn aan toewijzingIngangsdatum in Bemiddelingspecificatie. |
| [[Leveringperiode.sleuteldatum]] | [[LRG0006]] | LRG0006: Sleuteldatum in Leveringperiode moet kleiner zijn dan ingangsdatum in Leveringperiode. |
| [[Leveringperiode.vaststellingMoment]] | [[GGR0018]] | GGR0018: VaststellingMoment mag niet in de toekomst liggen. |
| [[Leveringperiode.vaststellingMoment]] | [[LRI0004]] | LRI0004: Hoe moet worden omgegaan met vaststellingMoment in het Leveringsregister? |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_DatumTijd]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/leveringperiode/>
- Opgehaald: 2026-12-22
