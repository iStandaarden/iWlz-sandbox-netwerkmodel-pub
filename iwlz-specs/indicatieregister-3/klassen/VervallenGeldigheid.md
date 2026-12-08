---
type: klasse
model: indicatieregister-3
naam: VervallenGeldigheid
aantal-attributen: 6
sleutel-attributen:
  - vervallenGeldigheidID
  - wlzIndicatieID
  - vervaldatum
  - vaststellingMoment
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/vervallengeldigheid/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - indicatieregister-3
  - klasse
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-10-23.

# VervallenGeldigheid

Vervaldatum van het indicatiebesluit en de datum waarop de vervaldatum is vastgesteld.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Vervallen geldigheid.vervallenGeldigheidID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit VervallenGeldigheid. |
| [[Vervallen geldigheid.wlzIndicatieID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit WlzIndicatie. |
| [[Vervallen geldigheid.vervaldatum]] | [[LDT_Datum]] | 1 | ja | Datum waarop de rechtsgeldigheid van een indicatiebesluit vervalt als gevolg van de afgifte van een nieuw indicatiebesluit of het overlijden van de cliënt. De vervaldatum is de laatste dag waarop het indicatiebesluit nog geldig is. |
| [[Vervallen geldigheid.vaststellingMoment]] | [[LDT_DatumTijd]] | 1 | ja | Datum en tijdstip waarop het CIZ de vervaldatum van het indicatiebesluit heeft vastgesteld. |
| [[Vervallen geldigheid.reden]] | [[LDT_RedenVervallenGeldigheidIndicatie]] | 1 |  | Aanduiding van de reden voor het vervallen van de rechtsgeldigheid van het indicatiebesluit. |
| [[Vervallen geldigheid.nieuwVerantwoordelijkZorgkantoor]] | [[LDT_ZorgkantoorCode]] | [0..1] |  | Zorgkantoor dat bij de afgifte van een herindicatie op grond van het BRP-adres (of het verblijfadres) van de cliënt het verantwoordelijke zorgkantoor is. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| VervallenGeldigheid | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Vervallen geldigheid.nieuwVerantwoordelijkZorgkantoor]] | [[IRG0032]] | IRG0032: Als reden gevuld is met 1 (herindicatie), dan nieuwVerantwoordelijkZorgkantoor verplicht vullen, anders nieuwVerantwoordelijkZorgkantoor leeg laten. |
| [[Vervallen geldigheid.vaststellingMoment]] | [[GGR0018]] | GGR0018: VaststellingMoment mag niet in de toekomst liggen. |
| [[Vervallen geldigheid.vervaldatum]] | [[IRG0030]] | IRG0030: Vervaldatum vullen met een datum die kleiner is dan einddatum WlzIndicatie. |
| [[Vervallen geldigheid.vervaldatum]] | [[IRG0031]] | IRG0031: Vervaldatum vullen met een datum die kleiner is dan de eerder vastgelegde vervaldatum(s). |
| [[LDT_ZorgkantoorCode]] | [[RS011]] | RS011: Maximale lengte 4 posities |
| [[LDT_DatumTijd]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/vervallengeldigheid/>
- Opgehaald: 2026-10-23
