---
type: klasse
model: indicatieregister-3
naam: ContactPersoon
aantal-attributen: 20
sleutel-attributen:
  - contactPersoonID
  - clientID
  - relatienummer
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/contactpersoon/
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

# ContactPersoon

Persoonsgegevens van de relatie van de cliënt.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Contact persoon.contactPersoonID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit ContactPersoon. |
| [[Contact persoon.clientID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Client. |
| [[Contact persoon.relatienummer]] | [[LDT_Persoonsid]] | 1 | ja | Identificerend nummer van de relatie van een cliënt. |
| [[Contact persoon.volgorde]] | [[LDT_Volgorde]] | [0..1] |  | Aanduiding van de prioriteit van de contactpersoon. |
| [[Contact persoon.soortRelatie]] | [[LDT_SoortRelatie]] | 1 |  | De soort relatie die een persoon ten opzichte van de cliënt heeft. |
| [[Contact persoon.rol]] | [[LDT_Rol]] | [0..1] |  | Aanduiding van de rol die een contactpersoon heeft ten opzichte van de cliënt. |
| [[Contact persoon.relatie]] | [[LDT_Relatie]] | [0..1] |  | Aanduiding van de familiaire relatie die een contactpersoon heeft ten opzichte van de cliënt. |
| [[Contact persoon.geslachtsnaam]] | [[LDT_Naam]] | [0..1] |  | Wettelijk vastgelegde achternaam die iemand bij de geboorte erft van de vader of moeder. |
| [[Contact persoon.voorvoegselGeslachtsnaam]] | [[LDT_Voorvoegsel]] | [0..1] |  | Verzameling van een of meer voorzetsels/lidwoorden, die aan het significante deel van de achternaam van een persoon vooraf gaat en daar een onderdeel van is. |
| [[Contact persoon.partnernaam]] | [[LDT_Naam]] | [0..1] |  | Na het voltrekken van een huwelijk of na een officiele partnerregistratie van de partner aangenomen familienaam. |
| [[Contact persoon.voorvoegselPartnernaam]] | [[LDT_Voorvoegsel]] | [0..1] |  | Verzameling van een of meer voorzetsels/lidwoorden, die aan het significante deel van de achternaam van een persoon vooraf gaat en daar een onderdeel van is. |
| [[Contact persoon.voornamen]] | [[LDT_Naam]] | [0..1] |  | De verzameling namen die, gescheiden door spaties, aan de geslachtsnaam voorafgaat. |
| [[Contact persoon.voorletters]] | [[LDT_Voorletters]] | [0..1] |  | De verzameling van letters die wordt gevormd door de eerste letter van alle in volgorde voorkomende voornamen van een persoon. |
| [[Contact persoon.roepnaam]] | [[LDT_Naam]] | [0..1] |  | Voornaam waarmee je iemand aanspreekt. |
| [[Contact persoon.naamgebruik]] | [[LDT_NaamGebruik]] | [0..1] |  | Aanduiding naamgebruik (gecodeerd). |
| [[Contact persoon.geslacht]] | [[LDT_Geslacht]] | [0..1] |  | De sekse van een persoon, zoals bij geboorte formeel vastgesteld of nadien formeel gewijzigd. |
| [[Contact persoon.geboortedatum]] | [[LDT_Datum]] | [0..1] |  | Geboortedatum van de cliënt of relatie. |
| [[Contact persoon.geboortedatumgebruik]] | [[LDT_DatumGebruik]] | [0..1] |  | Indicator die aangeeft welk deel van de voorafgaande datum gebruikt mag worden. |
| [[Contact persoon.ingangsdatum]] | [[LDT_Datum]] | 1 |  | De datum die aangeeft vanaf welke datum de contactpersoon geldig is. |
| [[Contact persoon.einddatum]] | [[LDT_Datum]] | [0..1] |  | De datum die aangeeft tot en met welke datum de contactpersoon geldig is. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| ContactPersoon | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| ContactPersoon | [[IRI0002]] | IRI0002: Hoe wordt de naam van een cliënt of relatie vastgelegd?` |
| [[Contact persoon.einddatum]] | [[GGR0013]] | GGR0013: Einddatum vullen met een datum die groter is dan, of gelijk is aan ingangsdatum. |
| [[Contact persoon.geboortedatum]] | [[GGR0008]] | GGR0008: Als soortRelatie gevuld is met 12 (Partner/echtgeno(o)t(e)), dan geboortedatum verplicht vullen. |
| [[Contact persoon.geboortedatum]] | [[GGR0010]] | GGR0010: Geboortedatum vullen met een datum die niet meer dan 120 jaar voor de datum van registratie ligt, tenzij geboortedatum onbekend is. |
| [[Contact persoon.geboortedatum]] | [[IRI0003]] | IRI0003: Hoe moet worden omgegaan met een geboortedatum? |
| [[Contact persoon.geboortedatumgebruik]] | [[GGR0009]] | GGR0009: Geboortedatumgebruik en geboortedatum zodanig vullen dat deze met elkaar in overeenstemming zijn. |
| [[Contact persoon.geslacht]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Contact persoon.naamgebruik]] | [[GGR0007]] | GGR0007: Als partnernaam gevuld is, dan naamgebruik vullen met 1, 2, 3 of 4. Als partnernaam leeg is, dan naamgebruik vullen met 1. |
| [[Contact persoon.relatie]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Contact persoon.rol]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Contact persoon.soortRelatie]] | [[GGR0006]] | GGR0006: SoortRelatie niet vullen met 25 (Wijkcoach). |
| [[Contact persoon.soortRelatie]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Contact persoon.volgorde]] | [[GGR0005]] | GGR0005: Als soortRelatie niet gevuld is met 12 (Partner/echtgeno(o)t(e)), dan volgorde verplicht vullen. |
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

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/contactpersoon/>
- Opgehaald: 2026-12-22
