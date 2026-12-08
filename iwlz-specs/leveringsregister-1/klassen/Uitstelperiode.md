---
type: klasse
model: leveringsregister-1
naam: Uitstelperiode
aantal-attributen: 8
sleutel-attributen:
  - uitstelperiodeID
  - leveringID
  - ingangsdatum
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/uitstelperiode/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - leveringsregister-1
  - klasse
productset-status: actief
---

# Uitstelperiode

Periode waarin levering van de toegewezen zorg of ondersteuning is uitgesteld en de cliënt op levering wacht.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Uitstelperiode.uitstelperiodeID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Uitstelperiode. |
| [[Uitstelperiode.leveringID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Levering. |
| [[Uitstelperiode.ingangsdatum]] | [[LDT_Datum]] | 1 | ja | Eerste datum van de periode van uitstel. |
| [[Uitstelperiode.vaststellingMoment]] | [[LDT_DatumTijd]] | 1 |  | Datum en tijdstip waarop de aanbieder de nieuwe of gewijzigde periode van uitstel van levering van zorg of ondersteuning heeft vastgesteld. |
| [[Uitstelperiode.reden]] | [[LDT_RedenUitstelLevering]] | 1 |  | Aanduiding van de reden waarom de levering van zorg of ondersteuning is uitgesteld. |
| [[Uitstelperiode.leveringsstatus]] | [[LDT_Leveringsstatus]] | 1 |  | Aanduiding van de status van de te leveren zorg. |
| [[Uitstelperiode.leveringsstatusClassificatie]] | [[LDT_LeveringsstatusClassificatie]] | 1 |  | Aanduiding van een nadere classificatie van de leveringsstatus; geeft duidelijker beeld van de situatie van de cliënt (wens van de klant en noodzaak tot plaatsing) en biedt meer inzicht in de wachtlijsten. |
| [[Uitstelperiode.einddatum]] | [[LDT_Datum]] | [0..1] |  | Laatste datum van de periode van uitstel. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Uitstelperiode | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| Uitstelperiode | [[LRG0011]] | LRG0011: Een Uitstelperiode mag alleen op een Leveringperiode volgen als beeindigingReden in Leveringperiode de waarde '20' (Levering zorg of ondersteuning is tijdelijk beeindigd (toewijzing aanhouden)) heeft. |
| [[Uitstelperiode.einddatum]] | [[LRG0015]] | LRG0015: Einddatum in Uitstelperiode moet groter dan of gelijk zijn aan ingangsdatum in Uitstelperiode. |
| [[Uitstelperiode.einddatum]] | [[LRG0016]] | LRG0016: Einddatum in Uitstelperiode mag niet in de toekomst liggen, tenzij einddatum in Uitstelperiode gelijk is aan toewijzingIngangsdatum in Bemiddelingspecificatie. |
| [[Uitstelperiode.ingangsdatum]] | [[LRG0012]] | LRG0012: Ingangsdatum in Uitstelperiode mag niet in de toekomst liggen, tenzij ingangsdatum in Uitstelperiode gelijk is aan toewijzingIngangsdatum in Bemiddelingspecificatie. |
| [[Uitstelperiode.leveringsstatus]] | [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[Uitstelperiode.leveringsstatus]] | [[LRG0013]] | LRG0013: Leveringsstatus in Uitstelperiode moet toegestaan zijn bij reden in Uitstelperiode. |
| [[Uitstelperiode.leveringsstatus]] | [[LRI0009]] | LRI0009: Hoe moet de leveringsstatus worden gevuld in Uitstelperiode? |
| [[Uitstelperiode.leveringsstatusClassificatie]] | [[LRG0014]] | LRG0014: LeveringsstatusClassificatie in Uitstelperiode moet toegestaan zijn bij leveringsstatus in Uitstelperiode. |
| [[Uitstelperiode.leveringsstatusClassificatie]] | [[LRI0003]] | LRI0003: Hoe moet de classificatie bij de leveringsstatus worden gevuld? |
| [[Uitstelperiode.reden]] | [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[Uitstelperiode.reden]] | [[LRI0007]] | LRI0007: Welke reden moet gebruikt worden in Uitstelperiode om aan te geven dat de levering van zorg of ondersteuning is uitgesteld en er sprake is van een wachtsituatie? |
| [[Uitstelperiode.vaststellingMoment]] | [[GGR0018]] | GGR0018: VaststellingMoment mag niet in de toekomst liggen. |
| [[Uitstelperiode.vaststellingMoment]] | [[LRI0004]] | LRI0004: Hoe moet worden omgegaan met vaststellingMoment in het Leveringsregister? |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_DatumTijd]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/uitstelperiode/>
- Opgehaald: 2026-10-23
