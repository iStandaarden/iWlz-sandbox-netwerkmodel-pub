---
type: klasse
model: leveringsregister-1
naam: Verzoek
aantal-attributen: 12
sleutel-attributen:
  - verzoekID
  - leveringID
  - verzoekdatum
  - product
  - toewijzingSoort
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/verzoek/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - klasse
productset-status: actief
---

# Verzoek

Gegevens over een verzoek (aanvraag) voor een of meer nieuwe of aangepaste toewijzingen.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Verzoek.verzoekID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Verzoek. |
| [[Verzoek.leveringID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Levering. |
| [[Verzoek.verzoekdatum]] | [[LDT_Datum]] | 1 | ja | Datum waarop het verzoek is ingediend. |
| [[Verzoek.product]] | [[LDT_Product]] | 1 | ja | Aanduiding van een product, dienst of resultaat voor het leveren van zorg of ondersteuning aan de cliënt. |
| [[Verzoek.toewijzingSoort]] | [[LDT_SoortToewijzing]] | 1 | ja | Aanduiding van de soort toewijzing. |
| [[Verzoek.leveringsvorm]] | [[LDT_Leveringsvorm]] | 1 |  | Aanduiding van de vorm waarin de zorg geleverd moet worden. Bij zorg in natura geeft de leveringsvorm tevens aan waar de zorg geleverd moet worden (thuis, in de instelling of deels thuis en deels in de instelling). |
| [[Verzoek.volume]] | [[LDT_Volume]] | [0..1] |  | Aanduiding van de hoeveelheid gevraagde zorg of ondersteuning. |
| [[Verzoek.eenheid]] | [[LDT_Eenheid]] | [0..1] |  | Aanduiding van de eenheid waarin de hoeveelheid gevraagde zorg of ondersteuning is uitgedrukt. |
| [[Verzoek.frequentie]] | [[LDT_Frequentie]] | [0..1] |  | Aanduiding van de regelmaat waarmee de gevraagde zorg of ondersteuning geleverd moet worden. |
| [[Verzoek.doelmatig]] | [[LDT_JaNee]] | [0..1] |  | Aanduiding die aangeeft of het verzoek binnen het toegestane budget past. |
| [[Verzoek.toeslagreden]] | [[LDT_ToeslagReden]] | [0..1] |  | Aanduiding van de reden waarom een toeslag wordt aangevraagd. |
| [[Verzoek.verantwoord]] | [[LDT_JaNee]] | [0..1] |  | Aanduiding die aangeeft of de zorg of ondersteuning verantwoord geleverd kan worden. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Verzoek | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| Verzoek | [[LRG0024]] | LRG0024: Een Verzoek moet horen bij een Regiehouder. |
| [[Verzoek.doelmatig]] | [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[Verzoek.doelmatig]] | [[LRG0035]] | LRG0035: Doelmatig in Verzoek moet gevuld zijn als leveringsvorm in Verzoek de waarde '7' (Modulair Pakket Thuis (MPT)) of '8' (Deeltijdverblijf (DTV)) heeft, anders moet doelmatig in Verzoek leeg zijn. |
| [[Verzoek.eenheid]] | [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[Verzoek.eenheid]] | [[LRG0032]] | LRG0032: Eenheid in Verzoek moet gevuld zijn als leveringsvorm in Verzoek de waarde '8' (Deeltijdverblijf (DTV)) heeft, anders moet eenheid in Verzoek leeg zijn. |
| [[Verzoek.frequentie]] | [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[Verzoek.frequentie]] | [[LRG0033]] | LRG0033: Frequentie in Verzoek moet gevuld zijn als eenheid in Verzoek gevuld is, anders moet frequentie in Verzoek leeg zijn. |
| [[Verzoek.frequentie]] | [[LRG0034]] | LRG0034: Frequentie in Verzoek moet de waarde 'P1W' (Per week) hebben als eenheid in Verzoek de waarde '14' (Etmaal) heeft. |
| [[Verzoek.leveringsvorm]] | [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[Verzoek.leveringsvorm]] | [[LRG0027]] | LRG0027: Leveringsvorm in Verzoek mag niet de waarde '2' (Persoonsgebonden budget (PGB)) of de waarde '9' (Verkeerde bed (VKB)) hebben. |
| [[Verzoek.product]] | [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[Verzoek.toeslagreden]] | [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[Verzoek.toeslagreden]] | [[LRG0036]] | LRG0036: Toeslagreden in Verzoek moet gevuld zijn als doelmatig in Verzoek de waarde '2' (Nee) heeft, anders moet toeslagreden in Verzoek leeg zijn. |
| [[Verzoek.toewijzingSoort]] | [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[Verzoek.toewijzingSoort]] | [[LRG0026]] | LRG0026: ToewijzingSoort in Verzoek mag niet de waarde '5' (Administratief) hebben. |
| [[Verzoek.verantwoord]] | [[GGR0014]] | GGR0014: Attribuut moet gevuld zijn met een waarde uit de gekoppelde codelijst. |
| [[Verzoek.verantwoord]] | [[LRG0037]] | LRG0037: Verantwoord in Verzoek moet gevuld zijn als leveringsvorm in Verzoek de waarde '7' (Modulair Pakket Thuis (MPT)) of de waarde '8' (Deeltijdverblijf (DTV)) heeft, anders moet verantwoord in Verzoek leeg zijn. |
| [[Verzoek.verzoekdatum]] | [[LRG0025]] | LRG0025: Verzoekdatum in Verzoek mag niet in de toekomst liggen. |
| [[Verzoek.volume]] | [[LRG0030]] | LRG0030: Volume in Verzoek moet gevuld zijn als eenheid in Verzoek gevuld is, anders moet volume in Verzoek leeg zijn. |
| [[Verzoek.volume]] | [[LRG0031]] | LRG0031: Volume in Verzoek moet de waarde '3.5' of '4.0' of '4.5' hebben als eenheid in Verzoek de waarde '14' (Etmaal) heeft. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/verzoek/>
- Opgehaald: 2026-12-22
