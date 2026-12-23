---
type: klasse
model: indicatieregister-3
naam: Adres
aantal-attributen: 13
sleutel-attributen:
  - adresID
  - contactgegevensID
  - adressoort
  - ingangsdatum
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/adres/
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

# Adres

n.v.t

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Adres.adresID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Adres. |
| [[Adres.contactgegevensID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Contactgegevens. |
| [[Adres.adressoort]] | [[LDT_AdresSoort]] | 1 | ja | Nadere typering van het adres. |
| [[Adres.straatnaam]] | [[LDT_Straatnaam]] | [0..1] |  | De officiele door de gemeente vastgestelde naam van een straat. |
| [[Adres.huisnummer]] | [[LDT_Huisnummer]] | [0..1] |  | De numerieke aanduiding zoals de gemeente die aan het object heeft toegekend. |
| [[Adres.huisletter]] | [[LDT_Huisletter]] | [0..1] |  | Een alfabetisch teken achter het huisnummer zoals dit door het gemeentebestuur is toegekend. |
| [[Adres.huisnummertoevoeging]] | [[LDT_HuisnummerToevoeging]] | [0..1] |  | Die letters of tekens die noodzakelijk zijn om, naast huisnummer en -letter, de brievenbus te vinden. |
| [[Adres.postcode]] | [[LDT_Postcode]] | [0..1] |  | Aanduiding van de (inter)nationale postcode. Dit veld is geschikt voor zowel de Nederlandse als niet-Nederlandse postcodes. |
| [[Adres.plaatsnaam]] | [[LDT_Plaatsnaam]] | [0..1] |  | De door de gemeente vastgestelde naam van een woonplaats. |
| [[Adres.landcode]] | [[LDT_LandCode]] | [0..1] |  | Identificatie van een (historisch/actueel) land of gebiedsdeel. |
| [[Adres.aanduidingWoonadres]] | [[LDT_AanduidingWoonadres]] | [0..1] |  | De aanduiding die wordt gebruikt voor adressen die niet zijn voorzien van de gebruikelijke straatnaam en huisnummeraanduidingen. |
| [[Adres.ingangsdatum]] | [[LDT_Datum]] | 1 | ja | De datum die aangeeft vanaf welke datum het adres geldig is. |
| [[Adres.einddatum]] | [[LDT_Datum]] | [0..1] |  | De datum die aangeeft tot en met welke datum het adres geldig is. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Adres | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| Adres | [[IRG0022]] | IRG0022: Als afgiftedatum in WlzIndicatie groter is dan 1 maart 2007 en soortRelatie gevuld is met 12 (Partner/echtgeno(o)t(e)), dan moeten huisnummer en postcode in Adres gevuld zijn. |
| Adres | [[IRG0023]] | IRG0023: Van een ContactPersoon moet een Telefoonnummer en/of Adres worden geregistreerd. |
| [[Adres.aanduidingWoonadres]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Adres.adressoort]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Adres.adressoort]] | [[IRG0029]] | IRG0029: Bij een Client moet minimaal één Adres voorkomen waarin adressoort gevuld is met 01 (BRP-adres) of 03 (Verblijfadres). |
| [[Adres.einddatum]] | [[GGR0013]] | GGR0013: Einddatum vullen met een datum die groter is dan, of gelijk is aan ingangsdatum. |
| [[Adres.huisnummer]] | [[GGR0015]] | GGR0015: Als land(code) gevuld is met NL (Nederland), dan huisnummer verplicht vullen. |
| [[Adres.landcode]] | [[GGR0012]] | GGR0012: Als postcode gevuld is, dan land(code) verplicht vullen, anders land(code) leeg laten. |
| [[Adres.landcode]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Adres.postcode]] | [[GGR0011]] | GGR0011: Als adressoort gevuld is met 01 (BRP-adres) of 03 (Verblijfadres), dan postcode verplicht vullen. |
| [[LDT_AanduidingWoonadres]] | [[RS009]] | RS009: Maximale lengte 2 posities |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_AdresSoort]] | [[RS009]] | RS009: Maximale lengte 2 posities |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Huisletter]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_Huisnummer]] | [[RS001]] | RS001: Minimale waarde 0 |
| [[LDT_Huisnummer]] | [[RS004]] | RS004: Maximale waarde 99999 (5*9) |
| [[LDT_HuisnummerToevoeging]] | [[RS011]] | RS011: Maximale lengte 4 posities |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_LandCode]] | [[RS009]] | RS009: Maximale lengte 2 posities |
| [[LDT_Plaatsnaam]] | [[RS026]] | RS026: Maximale lengte 80 posities |
| [[LDT_Postcode]] | [[RS014]] | RS014: Maximale lengte 8 posities |
| [[LDT_Straatnaam]] | [[RS020]] | RS020: Maximale lengte 24 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/adres/>
- Opgehaald: 2026-12-22
