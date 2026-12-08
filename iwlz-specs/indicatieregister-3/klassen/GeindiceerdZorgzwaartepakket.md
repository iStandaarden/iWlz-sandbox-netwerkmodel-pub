---
type: klasse
model: indicatieregister-3
naam: GeindiceerdZorgzwaartepakket
aantal-attributen: 9
sleutel-attributen:
  - geindiceerdZorgzwaartepakketID
  - wlzIndicatieID
  - zzpCode
  - ingangsdatum
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/geindiceerdzorgzwaartepakket/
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

# GeindiceerdZorgzwaartepakket

Gegevens over een geïndiceerd zorgzwaartepakket.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Geindiceerd zorgzwaartepakket.geindiceerdZorgzwaartepakketID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit GeindiceerdZorgzwaartepakket. |
| [[Geindiceerd zorgzwaartepakket.wlzIndicatieID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit WlzIndicatie. |
| [[Geindiceerd zorgzwaartepakket.zzpCode]] | [[LDT_ZzpCode]] | 1 | ja | Gecodeerde aanduiding van een zorgzwaartepakket. |
| [[Geindiceerd zorgzwaartepakket.ingangsdatum]] | [[LDT_Datum]] | 1 | ja | De datum die aangeeft vanaf welke datum de geïndiceerde zorgeenheid rechtsgeldig is. |
| [[Geindiceerd zorgzwaartepakket.einddatum]] | [[LDT_Datum]] | [0..1] |  | De datum die aangeeft tot en met welke datum de geïndiceerde zorgeenheid rechtsgeldig is. |
| [[Geindiceerd zorgzwaartepakket.voorkeurClient]] | [[LDT_VoorkeurClient]] | [0..1] |  | Gecodeerde aanduiding van de voorkeur van de cliënt ten aanzien van plaats en vorm van zorglevering. |
| [[Geindiceerd zorgzwaartepakket.instellingVoorkeur]] | [[LDT_iWlzAgbCode]] | [0..1] |  | Identificerende code van de instelling die de voorkeur heeft van de cliënt. |
| [[Geindiceerd zorgzwaartepakket.financiering]] | [[LDT_Financiering]] | 1 |  | Gecodeerde aanduiding van de regeling op basis waarvan de zorg gefinancierd wordt. |
| [[Geindiceerd zorgzwaartepakket.commentaar]] | [[LDT_Commentaar]] | [0..1] |  | Vrije tekst (bijvoorbeeld toelichting) in een bericht. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| GeindiceerdZorgzwaartepakket | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| GeindiceerdZorgzwaartepakket | [[IRG0028]] | IRG0028: Wanneer WlzIndicatie meer GeindiceerdeZorgzwaartepakketten bevat, dan mogen de geldigheidsduren van deze GeindiceerdeZorgzwaartepakketten elkaar niet overlappen. |
| [[Geindiceerd zorgzwaartepakket.einddatum]] | [[GGR0013]] | GGR0013: Einddatum vullen met een datum die groter is dan, of gelijk is aan ingangsdatum. |
| [[Geindiceerd zorgzwaartepakket.einddatum]] | [[IRG0024]] | IRG0024: De grootste einddatum in GeindiceerdZorgzwaartepakket moet gelijk zijn aan einddatum in WlzIndicatie. |
| [[Geindiceerd zorgzwaartepakket.financiering]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Geindiceerd zorgzwaartepakket.instellingVoorkeur]] | [[IRG0027]] | IRG0027: De AGB-code in instellingVoorkeur moet geldig zijn, volgens de iWlz-AGB-codelijst, op ingangsdatum in GeindiceerdZorgzwaartepakket. |
| [[Geindiceerd zorgzwaartepakket.voorkeurClient]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Geindiceerd zorgzwaartepakket.voorkeurClient]] | [[IRI0006]] | IRI0006: Hoe moet voorkeurClient gevuld worden? |
| [[Geindiceerd zorgzwaartepakket.zzpCode]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Financiering]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_iWlzAgbCode]] | [[RS014]] | RS014: Maximale lengte 8 posities |
| [[LDT_iWlzAgbCode]] | [[RS036]] | RS036: Vullen met 8 cijfers. |
| [[LDT_VoorkeurClient]] | [[RS009]] | RS009: Maximale lengte 2 posities |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_ZzpCode]] | [[RS010]] | RS010: Maximale lengte 3 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/geindiceerdzorgzwaartepakket/>
- Opgehaald: 2026-10-23
