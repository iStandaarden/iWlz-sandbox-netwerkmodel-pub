---
type: klasse
model: leveringsregister-1
naam: Afstel
aantal-attributen: 6
sleutel-attributen:
  - afstelID
  - leveringID
  - afsteldatum
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/afstel/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - klasse
productset-status: actief
---

# Afstel

Gegevens over het definitief niet doorgaan van de levering van de toegewezen zorg of ondersteuning.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Afstel.afstelID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Afstel. |
| [[Afstel.leveringID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Levering. |
| [[Afstel.afsteldatum]] | [[LDT_Datum]] | 1 | ja | Datum met ingang waarvan de levering van zorg of ondersteuning is afgesteld. |
| [[Afstel.vaststellingMoment]] | [[LDT_DatumTijd]] | 1 |  | Datum en tijdstip waarop de aanbieder het nieuwe of gewijzigde afstel van levering van zorg of ondersteuning heeft vastgesteld. |
| [[Afstel.reden]] | [[LDT_RedenAfstelLevering]] | 1 |  | Aanduiding van de reden waarom de levering van zorg of ondersteuning definitief niet doorgaat. |
| [[Afstel.aanbiederBestemming]] | [[LDT_AgbCode]] | [0..1] |  | Aanduiding van de aanbieder van wie de cliënt de zorg of ondersteuning gaat ontvangen. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Afstel | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| Afstel | [[LRG0017]] | LRG0017: Levering mag alleen een Afstel bevatten als soortToewijzing in Bemiddelingspecificatie de waarde '1' (Regulier) heeft. |
| [[Afstel.aanbiederBestemming]] | [[LRG0019]] | LRG0019: AanbiederBestemming in Afstel moet gevuld zijn als reden in Afstel de waarde '21' (Overdracht toewijzing) heeft, anders moet aanbiederBestemming in Afstel leeg zijn. |
| [[Afstel.aanbiederBestemming]] | [[LRG0020]] | LRG0020: De AGB-code in aanbiederBestemming in Afstel moet geldig zijn, volgens de iWlz-AGB-codelijst, op afsteldatum in Afstel. |
| [[Afstel.afsteldatum]] | [[LRG0018]] | LRG0018: Afsteldatum in Afstel mag niet in de toekomst liggen, tenzij afsteldatum in Afstel gelijk is aan toewijzingIngangsdatum in Bemiddelingspecificatie. |
| [[Afstel.reden]] | [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[Afstel.reden]] | [[LRI0008]] | LRI0008: Welke reden moet gebruikt worden in Afstel om aan te geven dat de levering van zorg of ondersteuning definitief niet doorgaat? |
| [[Afstel.vaststellingMoment]] | [[GGR0018]] | GGR0018: VaststellingMoment mag niet in de toekomst liggen. |
| [[Afstel.vaststellingMoment]] | [[LRI0004]] | LRI0004: Hoe moet worden omgegaan met vaststellingMoment in het Leveringsregister? |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_DatumTijd]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/afstel/>
- Opgehaald: 2026-12-22
