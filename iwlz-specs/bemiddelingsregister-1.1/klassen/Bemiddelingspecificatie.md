---
type: klasse
model: bemiddelingsregister-1.1
naam: Bemiddelingspecificatie
aantal-attributen: 16
sleutel-attributen:
  - bemiddelingspecificatieID
  - bemiddelingID
  - leveringsvorm
  - zzpCode
  - toewijzingIngangsdatum
  - instelling
  - uitvoerendZorgkantoor
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/bemiddelingspecificatie/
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

# Bemiddelingspecificatie

Toewijzing voor zorg in natura of pgb.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Bemiddelingspecificatie.bemiddelingspecificatieID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Bemiddelingspecificatie. |
| [[Bemiddelingspecificatie.bemiddelingID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Bemiddeling. |
| [[Bemiddelingspecificatie.leveringsvorm]] | [[LDT_Leveringsvorm]] | 1 | ja | Aanduiding van de vorm waarin de zorg geleverd moet worden. Bij zorg in natura geeft de leveringsvorm tevens aan waar de zorg geleverd moet worden (thuis, in de instelling of deels thuis en deels in de instelling). |
| [[Bemiddelingspecificatie.zzpCode]] | [[LDT_ZzpCode]] | 1 | ja | Aanduiding van het toegewezen zorgzwaartepakket. |
| [[Bemiddelingspecificatie.toewijzingIngangsdatum]] | [[LDT_Datum]] | 1 | ja | Eerste datum waarop de toegewezen zorg geleverd mag worden of het persoonsgebonden budget aangesproken mag worden. |
| [[Bemiddelingspecificatie.instelling]] | [[LDT_iWlzAgbCode]] | [0..1] | ja | Aanduiding van de instelling die de zorg levert of gaat leveren. |
| [[Bemiddelingspecificatie.uitvoerendZorgkantoor]] | [[LDT_ZorgkantoorCode]] | 1 | ja | Aanduiding van het zorgkantoor waarmee de instelling die de zorg levert of gaat leveren een contract heeft. Bij pgb: aanduiding van het zorgkantoor dat het persoonsgebonden budget heeft toegekend. N.B. Bij pgb is het verantwoordelijke zorgkantoor meestal ook het uitvoerende zorgkantoor. |
| [[Bemiddelingspecificatie.vaststellingMoment]] | [[LDT_DatumTijd]] | 1 |  | Datum en tijdstip waarop het zorgkantoor de toewijzing heeft vastgesteld. |
| [[Bemiddelingspecificatie.toewijzingEinddatum]] | [[LDT_Datum]] | [0..1] |  | Laatste datum waarop de toegewezen zorg geleverd mag worden of het persoonsgebonden budget aangesproken mag worden. |
| [[Bemiddelingspecificatie.percentage]] | [[LDT_Percentage]] | [0..1] |  | Toegewezen deel van het budget dat geldt voor het betreffende zorgprofiel (zorgzwaartepakket) uitgedrukt in een percentage. Geeft de hoeveelheid zorg aan die deze aanbieder mag leveren als deel van het geheel. |
| [[Bemiddelingspecificatie.opname]] | [[LDT_JaNee]] | [0..1] |  | Aanduiding die aangeeft of de cliënt wel of niet wordt opgenomen bij deze instelling. |
| [[Bemiddelingspecificatie.redenIntrekking]] | [[LDT_RedenIntrekking]] | [0..1] |  | Aanduiding van de reden voor het intrekken van de toewijzing. |
| [[Bemiddelingspecificatie.etmalen]] | [[LDT_Etmalen]] | [0..1] |  | Aanduiding van het aantal etmalen per week dat een cliënt die deeltijdverblijf ontvangt in de instelling woont. |
| [[Bemiddelingspecificatie.instellingBestemming]] | [[LDT_iWlzAgbCode]] | [0..1] |  | Aanduiding van de instelling die de zorglevering aan de cliënt overneemt. |
| [[Bemiddelingspecificatie.soortToewijzing]] | [[LDT_SoortToewijzing]] | 1 |  | Aanduiding van de soort toewijzing. |
| [[Bemiddelingspecificatie.pgbPercentage]] | [[LDT_Percentage]] | [0..1] |  | Toegewezen deel van het budget dat geldt voor het betreffende zorgprofiel (zorgzwaartepakket) uitgedrukt in een percentage. Geeft aan welk deel van de zorg bekostigd mag worden vanuit het pgb. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Bemiddelingspecificatie | [[BRG0022]] | BRG0022: De geldigheidsduur van een toewijzing (Bemiddelingspecificatie) moet vallen binnen de geldigheidsduur van de WlzIndicatie waar die toewijzing bij hoort. |
| Bemiddelingspecificatie | [[BRG0023]] | BRG0023: Wanneer er voor een cliënt meer toewijzingen voor zorg in natura zijn met dezelfde zzpCode, dezelfde leveringsvorm en dezelfde instelling, dan mogen de bijbehorende zorgtoewijzingperiodes niet overlappen. |
| Bemiddelingspecificatie | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Bemiddelingspecificatie.etmalen]] | [[BRG0031]] | BRG0031: Als leveringsvorm gevuld is met 8 (DTV), dan etmalen verplicht vullen, anders etmalen leeg laten. |
| [[Bemiddelingspecificatie.etmalen]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Bemiddelingspecificatie.instelling]] | [[BRG0025]] | BRG0025: De AGB-code in instelling in Bemiddelingspecificatie moet geldig zijn, volgens de iWlz-AGB-codelijst, op toewijzingIngangsdatum. |
| [[Bemiddelingspecificatie.instelling]] | [[BRG0048]] | BRG0048: Als leveringsvorm in Bemiddelingspecificatie gevuld is met 2 (Persoonsgebonden budget (PGB)), dan instelling in Bemiddelingspecificatie leeg laten, anders instelling in Bemiddelingspecificatie verplicht vullen. |
| [[Bemiddelingspecificatie.instellingBestemming]] | [[BRI0004]] | BRI0004: Hoe moet worden omgegaan met instellingBestemming in het Bemiddelingsregister? |
| [[Bemiddelingspecificatie.leveringsvorm]] | [[BRG0024]] | BRG0024: Leveringsvorm niet vullen met 9 (Verkeerde bed (VKB)). |
| [[Bemiddelingspecificatie.leveringsvorm]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Bemiddelingspecificatie.opname]] | [[BRG0029]] | BRG0029: Als leveringsvorm gevuld is met 4 (Verblijf) of 8 (DTV), dan opname verplicht vullen, anders opname leeg laten. |
| [[Bemiddelingspecificatie.opname]] | [[BRG0030]] | BRG0030: Als soortToewijzing gevuld is met 5 (Administratief), dan opname vullen met 1 (Ja) of opname leeg laten. |
| [[Bemiddelingspecificatie.opname]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Bemiddelingspecificatie.percentage]] | [[BRG0050]] | BRG0050: Als leveringsvorm in Bemiddelingspecificatie NIET gevuld is met 2 (Persoonsgebonden Budget (PGB)), dan percentage verplicht vullen, anders percentage leeg laten. |
| [[Bemiddelingspecificatie.percentage]] | [[BRG0051]] | BRG0051: De laatste twee posities van percentage vullen met nullen. |
| [[Bemiddelingspecificatie.percentage]] | [[BRI0006]] | BRI0006: Hoe moeten percentages gevuld worden? |
| [[Bemiddelingspecificatie.pgbPercentage]] | [[BRG0049]] | BRG0049: Als leveringsvorm in Bemiddelingspecificatie gevuld is met 2 (Persoonsgebonden Budget (PGB)), dan pgbPercentage verplicht vullen, anders pgbPercentage leeg laten. |
| [[Bemiddelingspecificatie.pgbPercentage]] | [[BRI0006]] | BRI0006: Hoe moeten percentages gevuld worden? |
| [[Bemiddelingspecificatie.redenIntrekking]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Bemiddelingspecificatie.soortToewijzing]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Bemiddelingspecificatie.toewijzingEinddatum]] | [[BRG0027]] | BRG0027: ToewijzingEinddatum vullen met een datum die groter is dan, of gelijk is aan toewijzingIngangsdatum. |
| [[Bemiddelingspecificatie.uitvoerendZorgkantoor]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Bemiddelingspecificatie.vaststellingMoment]] | [[BRG0026]] | BRG0026: VaststellingMoment vullen met een datum en tijdstip die niet in de toekomst liggen. |
| [[Bemiddelingspecificatie.vaststellingMoment]] | [[BRI0005]] | BRI0005: Hoe moet worden omgegaan met vaststellingMoment in het Bemiddelingsregister? |
| [[Bemiddelingspecificatie.zzpCode]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Etmalen]] | [[RS010]] | RS010: Maximale lengte 3 posities |
| [[LDT_iWlzAgbCode]] | [[RS014]] | RS014: Maximale lengte 8 posities |
| [[LDT_iWlzAgbCode]] | [[RS036]] | RS036: Vullen met 8 cijfers. |
| [[LDT_iWlzAgbCode]] | [[RS014]] | RS014: Maximale lengte 8 posities |
| [[LDT_iWlzAgbCode]] | [[RS036]] | RS036: Vullen met 8 cijfers. |
| [[LDT_Leveringsvorm]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_JaNee]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_Percentage]] | [[RS001]] | RS001: Minimale waarde 0 |
| [[LDT_Percentage]] | [[RS004]] | RS004: Maximale waarde 99999 (5*9) |
| [[LDT_Percentage]] | [[RS001]] | RS001: Minimale waarde 0 |
| [[LDT_Percentage]] | [[RS004]] | RS004: Maximale waarde 99999 (5*9) |
| [[LDT_RedenIntrekking]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_SoortToewijzing]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_ZorgkantoorCode]] | [[RS011]] | RS011: Maximale lengte 4 posities |
| [[LDT_DatumTijd]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_ZzpCode]] | [[RS010]] | RS010: Maximale lengte 3 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/bemiddelingspecificatie/>
- Opgehaald: 2026-12-22
