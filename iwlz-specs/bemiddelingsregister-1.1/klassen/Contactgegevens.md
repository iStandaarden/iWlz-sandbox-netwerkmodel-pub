---
type: klasse
model: bemiddelingsregister-1.1
naam: Contactgegevens
aantal-attributen: 19
sleutel-attributen:
  - contactgegevensID
  - clientID
  - contactpersoonID
  - adressoort
  - ingangsdatum
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/contactgegevens/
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

# Contactgegevens

Adres, telefoonnummer(s) en e-mailadres van de cliënt of een contactpersoon.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Contactgegevens.contactgegevensID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Contactgegevens. |
| [[Contactgegevens.clientID]] | [[LDT_UUID]] | [0..1] | ja | Technische sleutel van de entiteit Client. |
| [[Contactgegevens.contactpersoonID]] | [[LDT_UUID]] | [0..1] | ja | Technische sleutel van de entiteit Contactpersoon. |
| [[Contactgegevens.straatnaam]] | [[LDT_Straatnaam]] | [0..1] |  | Naam van de straat. |
| [[Contactgegevens.huisnummer]] | [[LDT_Huisnummer]] | [0..1] |  | Nummer van het huis in de straat. |
| [[Contactgegevens.huisletter]] | [[LDT_Huisletter]] | [0..1] |  | Alfabetisch teken achter het huisnummer. |
| [[Contactgegevens.huisnummertoevoeging]] | [[LDT_HuisnummerToevoeging]] | [0..1] |  | Letters of tekens die noodzakelijk zijn om, naast huisnummer en -letter, de brievenbus te vinden. |
| [[Contactgegevens.aanduidingWoonadres]] | [[LDT_AanduidingWoonadres]] | [0..1] |  | Aanduiding die wordt gebruikt voor adressen die niet zijn voorzien van de gebruikelijke straatnaam en huisnummeraanduidingen. |
| [[Contactgegevens.postcode]] | [[LDT_Postcode]] | [0..1] |  | Nationale of internationale postcode. |
| [[Contactgegevens.plaatsnaam]] | [[LDT_Plaatsnaam]] | [0..1] |  | Naam van de woonplaats. |
| [[Contactgegevens.land]] | [[LDT_LandCode]] | [0..1] |  | Aanduiding van het land dat bij het adres hoort. |
| [[Contactgegevens.adressoort]] | [[LDT_AdresSoort]] | 1 | ja | Aanduiding van het soort adres. |
| [[Contactgegevens.telefoonnummer01]] | [[LDT_Telefoonnummer]] | [0..1] |  | Telefoonnummer waarop de client of relatie van de cliënt te bereiken is. |
| [[Contactgegevens.landnummer01]] | [[LDT_Landnummer]] | [0..1] |  | Landnummer van het land dat hoort bij telefoonnummer 01. |
| [[Contactgegevens.telefoonnummer02]] | [[LDT_Telefoonnummer]] | [0..1] |  | Telefoonnummer waarop de client of relatie van de cliënt te bereiken is. |
| [[Contactgegevens.landnummer02]] | [[LDT_Landnummer]] | [0..1] |  | Landnummer van het land dat hoort bij telefoonnummer 02. |
| [[Contactgegevens.emailadres]] | [[LDT_Emailadres]] | [0..1] |  | E-mailadres van een cliënt of relatie. |
| [[Contactgegevens.ingangsdatum]] | [[LDT_Datum]] | 1 | ja | Eerste datum waarop de contactgegevens geldig zijn. |
| [[Contactgegevens.einddatum]] | [[LDT_Datum]] | [0..1] |  | Laatste datum waarop de contactgegevens geldig zijn. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Contactgegevens | [[BRG0005]] | BRG0005: Als afgiftedatum in WlzIndicatie groter is dan 1 maart 2007 en soortRelatie gevuld is met 12 (Partner/echtgeno(o)t(e)), dan huisnummer en postcode in Contactgegevens verplicht vullen. |
| Contactgegevens | [[BRG0006]] | BRG0006: Van een Contactpersoon moet een telefoonnummer en/of het huisnummer en de postcode worden geregistreerd. |
| Contactgegevens | [[BRG0018]] | BRG0018: Contactgegevens moeten een clientID of een contactpersoonID bevatten. Beide is niet toegestaan. |
| Contactgegevens | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Contactgegevens.aanduidingWoonadres]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Contactgegevens.adressoort]] | [[BRG0015]] | BRG0015: Adressoort niet vullen met 01 (BRP-adres). |
| [[Contactgegevens.adressoort]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Contactgegevens.einddatum]] | [[GGR0013]] | GGR0013: Einddatum vullen met een datum die groter is dan, of gelijk is aan ingangsdatum. |
| [[Contactgegevens.huisnummer]] | [[GGR0015]] | GGR0015: Als land(code) gevuld is met NL (Nederland), dan huisnummer verplicht vullen. |
| [[Contactgegevens.land]] | [[GGR0012]] | GGR0012: Als postcode gevuld is, dan land(code) verplicht vullen, anders land(code) leeg laten. |
| [[Contactgegevens.land]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Contactgegevens.landnummer01]] | [[BRG0016]] | BRG0016: Landnummer01 alleen vullen als telefoonnummer01 gevuld is. |
| [[Contactgegevens.landnummer02]] | [[BRG0017]] | BRG0017: Landnummer02 alleen vullen als telefoonnummer02 gevuld is. |
| [[Contactgegevens.postcode]] | [[GGR0011]] | GGR0011: Als adressoort gevuld is met 01 (BRP-adres) of 03 (Verblijfadres), dan postcode verplicht vullen. |
| [[Contactgegevens.telefoonnummer02]] | [[BRG0047]] | BRG0047: Telefoonnummer02 alleen vullen als telefoonnummer01 gevuld is. |
| [[LDT_AanduidingWoonadres]] | [[RS009]] | RS009: Maximale lengte 2 posities |
| [[LDT_AdresSoort]] | [[RS009]] | RS009: Maximale lengte 2 posities |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Emailadres]] | [[RS026]] | RS026: Maximale lengte 80 posities |
| [[LDT_Huisletter]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_Huisnummer]] | [[RS001]] | RS001: Minimale waarde 0 |
| [[LDT_Huisnummer]] | [[RS004]] | RS004: Maximale waarde 99999 (5*9) |
| [[LDT_HuisnummerToevoeging]] | [[RS011]] | RS011: Maximale lengte 4 posities |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_LandCode]] | [[RS009]] | RS009: Maximale lengte 2 posities |
| [[LDT_Landnummer]] | [[RS011]] | RS011: Maximale lengte 4 posities |
| [[LDT_Landnummer]] | [[RS011]] | RS011: Maximale lengte 4 posities |
| [[LDT_Plaatsnaam]] | [[RS026]] | RS026: Maximale lengte 80 posities |
| [[LDT_Postcode]] | [[RS014]] | RS014: Maximale lengte 8 posities |
| [[LDT_Straatnaam]] | [[RS020]] | RS020: Maximale lengte 24 posities |
| [[LDT_Telefoonnummer]] | [[RS018]] | RS018: Maximale lengte 15 posities |
| [[LDT_Telefoonnummer]] | [[RS046]] | RS046: Aaneengesloten vullen met cijfers. |
| [[LDT_Telefoonnummer]] | [[RS018]] | RS018: Maximale lengte 15 posities |
| [[LDT_Telefoonnummer]] | [[RS046]] | RS046: Aaneengesloten vullen met cijfers. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/contactgegevens/>
- Opgehaald: 2026-12-22
