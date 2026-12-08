---
type: klasse
model: indicatieregister-3
naam: Client
aantal-attributen: 20
sleutel-attributen:
  - clientID
  - bsn
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/client/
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

# Client

Persoonsgegevens van de cliënt.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Client.clientID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Client. |
| [[Client.bsn]] | [[LDT_BurgerServicenummer]] | 1 | ja | Een door de overheid toegekend identificerend nummer in het kader van het vereenvoudigen van het contact tussen overheid en burgers en het verminderen van de administratieve lasten. |
| [[Client.geheimeClient]] | [[LDT_JaNee]] | 1 |  | Indicatie of er vanwege veiligheidsoverwegingen extra zorgvuldig omgegaan moet worden met de gegevens van een cliënt. |
| [[Client.geboortedatum]] | [[LDT_Datum]] | 1 |  | Geboortedatum van de cliënt of relatie. |
| [[Client.geboortedatumgebruik]] | [[LDT_DatumGebruik]] | [0..1] |  | Indicator die aangeeft welk deel van de voorafgaande datum gebruikt mag worden. |
| [[Client.geslacht]] | [[LDT_Geslacht]] | 1 |  | De sekse van een persoon, zoals bij geboorte formeel vastgesteld of nadien formeel gewijzigd. |
| [[Client.burgerlijkeStaat]] | [[LDT_BurgerlijkeStaat]] | [0..1] |  | Unieke aanduiding die de rechtspositie van een cliënt al dan niet in relatie tot een of meer personen beschrijft. |
| [[Client.geslachtsnaam]] | [[LDT_Naam]] | 1 |  | Wettelijk vastgelegde achternaam die iemand bij de geboorte erft van de vader of moeder. |
| [[Client.voorvoegselGeslachtsnaam]] | [[LDT_Voorvoegsel]] | [0..1] |  | Verzameling van een of meer voorzetsels/lidwoorden, die aan het significante deel van de achternaam van een persoon vooraf gaat en daar een onderdeel van is. |
| [[Client.partnernaam]] | [[LDT_Naam]] | [0..1] |  | Na het voltrekken van een huwelijk of na een officiele partnerregistratie van de partner aangenomen familienaam. |
| [[Client.voorvoegselPartnernaam]] | [[LDT_Voorvoegsel]] | [0..1] |  | Verzameling van een of meer voorzetsels/lidwoorden, die aan het significante deel van de partnernaam vooraf gaat en daar een onderdeel van is. |
| [[Client.voornamen]] | [[LDT_Naam]] | [0..1] |  | De verzameling namen die, gescheiden door spaties, aan de geslachtsnaam voorafgaat. |
| [[Client.roepnaam]] | [[LDT_Naam]] | [0..1] |  | Voornaam waarmee je iemand aanspreekt. |
| [[Client.voorletters]] | [[LDT_Voorletters]] | [0..1] |  | De verzameling van letters die wordt gevormd door de eerste letter van alle in volgorde voorkomende voornamen van een persoon. |
| [[Client.naamgebruik]] | [[LDT_NaamGebruik]] | 1 |  | Aanduiding naamgebruik (gecodeerd). |
| [[Client.leefeenheid]] | [[LDT_Leefeenheid]] | 1 |  | Gecodeerde aanduiding van de leefsituatie van een cliënt. |
| [[Client.huisarts]] | [[LDT_AgbCode]] | [0..1] |  | Gecodeerde aanduiding van de huisarts van de cliënt, opgebouwd uit zorgverlenerssoort gevolgd door een uniek zorgverlenersnummer. |
| [[Client.communicatievorm]] | [[LDT_Communicatievorm]] | [0..1] |  | Gecodeerde aanduiding van de bijzondere vorm van communicatie die gebruikt dient te worden. |
| [[Client.taal]] | [[LDT_Taal]] | [0..1] |  | De taal van de cliënt waarin met de cliënt wordt gecommuniceerd. |
| [[Client.commentaar]] | [[LDT_Commentaar]] | [0..1] |  | Vrije tekst (bijvoorbeeld toelichting) in een bericht. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Client | [[GGR0004]] | GGR0004: Als er een huishouden met partner is, moet de partner als Contactpersoon worden opgenomen. |
| Client | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| Client | [[IRI0002]] | IRI0002: Hoe wordt de naam van een cliënt of relatie vastgelegd?` |
| [[Client.bsn]] | [[GGR0001]] | GGR0001: Bsn vullen met een nummer dat voldoet aan de 11-proef. |
| [[Client.burgerlijkeStaat]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Client.burgerlijkeStaat]] | [[IRG0013]] | IRG0013: BurgerlijkeStaat niet vullen met 3 (Gescheiden) of 6 (Gescheiden geregistreerd partner). |
| [[Client.communicatievorm]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Client.geboortedatum]] | [[GGR0010]] | GGR0010: Geboortedatum vullen met een datum die niet meer dan 120 jaar voor de datum van registratie ligt, tenzij geboortedatum onbekend is. |
| [[Client.geboortedatum]] | [[IRI0003]] | IRI0003: Hoe moet worden omgegaan met een geboortedatum? |
| [[Client.geboortedatumgebruik]] | [[GGR0009]] | GGR0009: Geboortedatumgebruik en geboortedatum zodanig vullen dat deze met elkaar in overeenstemming zijn. |
| [[Client.geheimeClient]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Client.geheimeClient]] | [[IRI0005]] | IRI0005: Wanneer is een cliënt geheim? |
| [[Client.geslacht]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Client.huisarts]] | [[GGR0002]] | GGR0002: De eerste twee posities van huisarts vullen met 01 (Huisartsen). |
| [[Client.leefeenheid]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Client.naamgebruik]] | [[GGR0007]] | GGR0007: Als partnernaam gevuld is, dan naamgebruik vullen met 1, 2, 3 of 4. Als partnernaam leeg is, dan naamgebruik vullen met 1. |
| [[Client.taal]] | [[GGR0003]] | GGR0003: Als communicatievorm gevuld is met 1 (Tolk taal), dan taal verplicht vullen, anders taal leeg laten. |
| [[LDT_BurgerServicenummer]] | [[RS015]] | RS015: Maximale lengte 9 posities |
| [[LDT_BurgerServicenummer]] | [[RS037]] | RS037: Vullen met 9 cijfers. |
| [[LDT_BurgerlijkeStaat]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Communicatievorm]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_DatumGebruik]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_JaNee]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_Geslacht]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_Naam]] | [[RS028]] | RS028: Maximale lengte 200 posities |
| [[LDT_AgbCode]] | [[RS014]] | RS014: Maximale lengte 8 posities |
| [[LDT_AgbCode]] | [[RS036]] | RS036: Vullen met 8 cijfers. |
| [[LDT_Leefeenheid]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_NaamGebruik]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_Naam]] | [[RS028]] | RS028: Maximale lengte 200 posities |
| [[LDT_Naam]] | [[RS028]] | RS028: Maximale lengte 200 posities |
| [[LDT_Taal]] | [[RS021]] | RS021: Maximale lengte 25 posities |
| [[LDT_Voorletters]] | [[RS013]] | RS013: Maximale lengte 6 posities |
| [[LDT_Voorletters]] | [[RS045]] | RS045: Aaneengesloten vullen (zonder punten of spaties). |
| [[LDT_Naam]] | [[RS028]] | RS028: Maximale lengte 200 posities |
| [[LDT_Voorvoegsel]] | [[RS016]] | RS016: Maximale lengte 10 posities |
| [[LDT_Voorvoegsel]] | [[RS016]] | RS016: Maximale lengte 10 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/client/>
- Opgehaald: 2026-10-23
