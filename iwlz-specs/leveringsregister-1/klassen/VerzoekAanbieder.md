---
type: klasse
model: leveringsregister-1
naam: VerzoekAanbieder
aantal-attributen: 8
sleutel-attributen:
  - verzoekAanbiederID
  - verzoekID
  - aanbieder
  - toewijzingIngangsdatum
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/verzoekaanbieder/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - leveringsregister-1
  - klasse
productset-status: actief
---

# VerzoekAanbieder

Gegevens over de aangevraagde toewijzing gespecificeerd per aanbieder.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Verzoek aanbieder.verzoekAanbiederID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit VerzoekAanbieder. |
| [[Verzoek aanbieder.verzoekID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Verzoek. |
| [[Verzoek aanbieder.aanbieder]] | [[LDT_AgbCode]] | 1 | ja | Aanduiding van de aanbieder waarvoor het verzoek (de aangevraagde toewijzing) bestemd is. |
| [[Verzoek aanbieder.toewijzingIngangsdatum]] | [[LDT_Datum]] | 1 | ja | Aangevraagde ingangsdatum van het toe te wijzen product. |
| [[Verzoek aanbieder.toewijzingEinddatum]] | [[LDT_Datum]] | [0..1] |  | Aangevraagde einddatum van het toe te wijzen product. |
| [[Verzoek aanbieder.toewijzingPercentage]] | [[LDT_Percentage]] | 1 |  | Aangevraagde deel van het budget dat geldt voor het betreffende product uitgedrukt in een percentage. |
| [[Verzoek aanbieder.opname]] | [[LDT_JaNee]] | [0..1] |  | Aanduiding of de cliënt wel of niet wordt opgenomen bij de aanbieder. |
| [[Verzoek aanbieder.regiehouder]] | [[LDT_JaNee]] | 1 |  | Aanduiding of de aanbieder op de ingangsdatum van de aangevraagde toewijzing regiehouder is of wordt voor de aangevraagde leveringsvorm. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| VerzoekAanbieder | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| VerzoekAanbieder | [[LRG0028]] | LRG0028: Als leveringsvorm in Verzoek de waarde '4' (Verblijf) heeft, dan mag er voor dezelfde toewijzingIngangsdatum maximaal één VerzoekAanbieder zijn waarin opname de waarde '1' (Ja) heeft. |
| VerzoekAanbieder | [[LRG0029]] | LRG0029: Als leveringsvorm in Verzoek de waarde '8' (Deeltijdverblijf (DTV)) heeft, dan moet er voor iedere dag van alle toewijzingperiodes in alle VerzoekAanbieders precies één VerzoekAanbieder zijn waarin opname de waarde '1' (Ja) heeft. |
| VerzoekAanbieder | [[LRG0038]] | LRG0038: Toewijzingperiodes in VerzoekAanbieders voor dezelfde aanbieder mogen niet overlappen. |
| [[Verzoek aanbieder.aanbieder]] | [[LRG0039]] | LRG0039: De AGB-code in VerzoekAanbieder moet geldig zijn, volgens de iWlz-AGB-codelijst, op toewijzingIngangsdatum in VerzoekAanbieder. |
| [[Verzoek aanbieder.opname]] | [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[Verzoek aanbieder.opname]] | [[LRG0042]] | LRG0042: Opname in VerzoekAanbieder moet gevuld zijn als leveringsvorm in Verzoek de waarde '4' (Verblijf) of de waarde '8' (deeltijdverblijf (DTV)) heeft, anders moet opname in VerzoekAanbieder leeg zijn. |
| [[Verzoek aanbieder.regiehouder]] | [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[Verzoek aanbieder.regiehouder]] | [[LRI0005]] | LRI0005: Hoe moet regiehouder in VerzoekAanbieder gevuld worden? |
| [[Verzoek aanbieder.toewijzingEinddatum]] | [[LRG0040]] | LRG0040: ToewijzingEinddatum in VerzoekAanbieder moet groter dan of gelijk zijn aan toewijzingIngangsdatum in VerzoekAanbieder. |
| [[Verzoek aanbieder.toewijzingPercentage]] | [[LRG0041]] | LRG0041: ToewijzingPercentage in VerzoekAanbieder moet in hele procenten gevuld zijn. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/verzoekaanbieder/>
- Opgehaald: 2026-10-23
