---
type: klasse
model: bemiddelingsregister-1.1
naam: Contactpersoon
aantal-attributen: 20
sleutel-attributen:
  - contactpersoonID
  - clientID
  - relatienummer
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/contactpersoon/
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

# Contactpersoon

Relatie van de cliënt die als contactpersoon optreedt.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Contactpersoon.contactpersoonID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Contactpersoon. |
| [[Contactpersoon.clientID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Client. |
| [[Contactpersoon.relatienummer]] | [[LDT_Persoonsid]] | 1 | ja | Identificerend nummer van de relatie van de cliënt. |
| [[Contactpersoon.volgorde]] | [[LDT_Volgorde]] | [0..1] |  | Aanduiding van de prioriteit van de contactpersoon. |
| [[Contactpersoon.soortRelatie]] | [[LDT_SoortRelatie]] | 1 |  | Aanduiding van de soort relatie die een persoon heeft ten opzichte van de cliënt. |
| [[Contactpersoon.rol]] | [[LDT_Rol]] | [0..1] |  | Aanduiding van de rol die een contactpersoon heeft ten opzichte van de cliënt. |
| [[Contactpersoon.relatie]] | [[LDT_Relatie]] | [0..1] |  | Aanduiding van de familiaire relatie die een contactpersoon heeft ten opzichte van de cliënt. |
| [[Contactpersoon.geslachtsnaam]] | [[LDT_Naam]] | [0..1] |  | Wettelijk vastgelegde achternaam die iemand bij de geboorte erft van de vader of moeder of van beide. |
| [[Contactpersoon.voorvoegselGeslachtsnaam]] | [[LDT_Voorvoegsel]] | [0..1] |  | Verzameling van een of meer voorzetsels/lidwoorden, die aan het significante deel van de achternaam van een persoon vooraf gaat en daar een onderdeel van is. |
| [[Contactpersoon.partnernaam]] | [[LDT_Naam]] | [0..1] |  | Na het voltrekken van een huwelijk of na een officiële partnerregistratie van de partner aangenomen familienaam. |
| [[Contactpersoon.voorvoegselPartnernaam]] | [[LDT_Voorvoegsel]] | [0..1] |  | Verzameling van een of meer voorzetsels/lidwoorden, die aan het significante deel van de achternaam van een persoon vooraf gaat en daar een onderdeel van is. |
| [[Contactpersoon.voornamen]] | [[LDT_Naam]] | [0..1] |  | Verzameling namen die, gescheiden door spaties, aan de geslachtsnaam voorafgaat. |
| [[Contactpersoon.voorletters]] | [[LDT_Voorletters]] | [0..1] |  | De verzameling van letters die wordt gevormd door de eerste letter van alle in volgorde voorkomende voornamen van een persoon. |
| [[Contactpersoon.roepnaam]] | [[LDT_Naam]] | [0..1] |  | Voornaam waarmee je iemand aanspreekt. |
| [[Contactpersoon.naamgebruik]] | [[LDT_NaamGebruik]] | [0..1] |  | Aanduiding die de volgorde van geslachtsnaam en partnernaam aangeeft. |
| [[Contactpersoon.geslacht]] | [[LDT_Geslacht]] | [0..1] |  | Aanduiding van het geslacht van de contactpersoon. |
| [[Contactpersoon.geboortedatum]] | [[LDT_Datum]] | [0..1] |  | Geboortedatum van de contactpersoon. |
| [[Contactpersoon.geboortedatumgebruik]] | [[LDT_DatumGebruik]] | [0..1] |  | Aanduiding van het deel van de geboortedatum dat gebruikt mag worden. |
| [[Contactpersoon.ingangsdatum]] | [[LDT_Datum]] | 1 |  | Eerste datum waarop de contactpersoon benaderd kan worden. |
| [[Contactpersoon.einddatum]] | [[LDT_Datum]] | [0..1] |  | Laatste datum waarop de contactpersoon benaderd kan worden. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Contactpersoon | [[BRG0052]] | BRG0052: Voor elke geldige Contactpersoon moet er op elk moment precies één geldig Contactgegevens zijn. |
| Contactpersoon | [[BRI0002]] | BRI0002: Hoe wordt de naam van een cliënt of relatie vastgelegd? |
| Contactpersoon | [[GGR0004]] | GGR0004: Als er een huishouden met partner is, moet de partner als Contactpersoon worden opgenomen. |
| Contactpersoon | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Contactpersoon.einddatum]] | [[GGR0013]] | GGR0013: Einddatum vullen met een datum die groter is dan, of gelijk is aan ingangsdatum. |
| [[Contactpersoon.geboortedatum]] | [[BRI0003]] | BRI0003: Hoe moet worden omgegaan met een geboortedatum? |
| [[Contactpersoon.geboortedatum]] | [[GGR0008]] | GGR0008: Als soortRelatie gevuld is met 12 (Partner/echtgeno(o)t(e)), dan geboortedatum verplicht vullen. |
| [[Contactpersoon.geboortedatum]] | [[GGR0010]] | GGR0010: Geboortedatum vullen met een datum die niet meer dan 120 jaar voor de datum van registratie ligt, tenzij geboortedatum onbekend is. |
| [[Contactpersoon.geboortedatumgebruik]] | [[GGR0009]] | GGR0009: Geboortedatumgebruik en geboortedatum zodanig vullen dat deze met elkaar in overeenstemming zijn. |
| [[Contactpersoon.geslacht]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Contactpersoon.naamgebruik]] | [[GGR0007]] | GGR0007: Als partnernaam gevuld is, dan naamgebruik vullen met 1, 2, 3 of 4. Als partnernaam leeg is, dan naamgebruik vullen met 1. |
| [[Contactpersoon.relatie]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Contactpersoon.rol]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Contactpersoon.soortRelatie]] | [[GGR0006]] | GGR0006: SoortRelatie niet vullen met 25 (Wijkcoach). |
| [[Contactpersoon.soortRelatie]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Contactpersoon.volgorde]] | [[GGR0005]] | GGR0005: Als soortRelatie niet gevuld is met 12 (Partner/echtgeno(o)t(e)), dan volgorde verplicht vullen. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_DatumGebruik]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_Geslacht]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_Naam]] | [[RS028]] | RS028: Maximale lengte 200 posities |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_NaamGebruik]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_Naam]] | [[RS028]] | RS028: Maximale lengte 200 posities |
| [[LDT_Persoonsid]] | [[RS019]] | RS019: Maximale lengte 20 posities |
| [[LDT_Naam]] | [[RS028]] | RS028: Maximale lengte 200 posities |
| [[LDT_SoortRelatie]] | [[RS009]] | RS009: Maximale lengte 2 posities |
| [[LDT_Volgorde]] | [[RS001]] | RS001: Minimale waarde 0 |
| [[LDT_Volgorde]] | [[RS002]] | RS002: Maximale waarde 99 |
| [[LDT_Voorletters]] | [[RS013]] | RS013: Maximale lengte 6 posities |
| [[LDT_Voorletters]] | [[RS045]] | RS045: Aaneengesloten vullen (zonder punten of spaties). |
| [[LDT_Naam]] | [[RS028]] | RS028: Maximale lengte 200 posities |
| [[LDT_Voorvoegsel]] | [[RS016]] | RS016: Maximale lengte 10 posities |
| [[LDT_Voorvoegsel]] | [[RS016]] | RS016: Maximale lengte 10 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/contactpersoon/>
- Opgehaald: 2026-12-22
