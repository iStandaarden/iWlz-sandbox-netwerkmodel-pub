---
type: klasse
model: indicatieregister-2
naam: WlzIndicatie
aantal-attributen: 12
sleutel-attributen:
  - wlzIndicatieID
  - clientID
  - bsn
  - besluitnummer
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-2/registers/indicatieregister_klassen/wlzindicatie/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - indicatieregister-2
  - klasse
productset-status: actief
---

# WlzIndicatie

De indicatie bevat de indicatiebesluitgegevens van de cliënt.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Wlz indicatie.wlzIndicatieID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit WlzIndicatie. |
| [[Wlz indicatie.clientID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit cliënt. |
| [[Wlz indicatie.bsn]] | [[LDT_BurgerServicenummer]] | 1 | ja | Een door de overheid toegekend identificerend nummer in het kader van het vereenvoudigen van het contact tussen overheid en burgers en het verminderen van de administratieve lasten. |
| [[Wlz indicatie.besluitnummer]] | [[LDT_Besluitnummer]] | 1 | ja | Identificerend nummer van een indicatiebesluit. |
| [[Wlz indicatie.soortWlzIndicatie]] | [[LDT_SoortIndicatie]] | 1 |  | Gecodeerde aanduiding van de soort indicatie. |
| [[Wlz indicatie.afgiftedatum]] | [[LDT_Datum]] | 1 |  | De datum waarop het indicatiebesluit is afgegeven. |
| [[Wlz indicatie.ingangsdatum]] | [[LDT_Datum]] | 1 |  | De datum die aangeeft vanaf welke datum het indicatiebesluit rechtsgeldig is. |
| [[Wlz indicatie.einddatum]] | [[LDT_Datum]] | [0..1] |  | Datum die aangeeft tot en met welke datum het indicatiebesluit rechtsgeldig is. |
| [[Wlz indicatie.meerzorg]] | [[LDT_JaNee]] | [0..1] |  | Gecodeerde aanduiding waarmee het CIZ aangeeft of meerzorg van toepassing zou kunnen zijn. |
| [[Wlz indicatie.initieelVerantwoordelijkZorgkantoor]] | [[LDT_ZorgkantoorCode]] | 1 |  | Zorgkantoor dat bij de afgifte van het Wlz-indicatiebesluit op grond van het BRP-adres (of het verblijfadres) van de cliënt het verantwoordelijke zorgkantoor is. |
| [[Wlz indicatie.vervaldatum]] | [[LDT_Datum]] | [0..1] |  | Datum waarop de rechtsgeldigheid van een indicatiebesluit vervalt als gevolg van de afgifte van een nieuw indicatiebesluit of het overlijden van de cliënt. De vervaldatum is de laatste dag waarop het indicatiebesluit nog geldig is. |
| [[Wlz indicatie.commentaar]] | [[LDT_Commentaar]] | [0..1] |  | Vrije tekst (bijvoorbeeld toelichting) in een bericht. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| WlzIndicatie | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Wlz indicatie.afgiftedatum]] | [[IRG0025]] | IRG0025: Als afgiftedatum groter of gelijk is aan 1 januari 2023 dan moet de kleinste ingangsdatum in GeindiceerdZorgzwaartepakket gelijk zijn aan ingangsdatum in WlzIndicatie. |
| [[Wlz indicatie.bsn]] | [[IRG0016]] | IRG0016: Bsn in WlzIndicatie moet gelijk zijn aan bsn in Client. |
| [[Wlz indicatie.einddatum]] | [[GGR0013]] | GGR0013: Einddatum vullen met een datum die groter is dan, of gelijk is aan ingangsdatum. |
| [[Wlz indicatie.initieelVerantwoordelijkZorgkantoor]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Wlz indicatie.meerzorg]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Wlz indicatie.meerzorg]] | [[IRI0007]] | IRI0007: Hoe wordt meerzorg gevuld? |
| [[Wlz indicatie.soortWlzIndicatie]] | [[IRG0017]] | IRG0017: SoortWlzIndicatie vullen met 1 (CIZ indicatie) of 4 (Experimenten). |
| [[Wlz indicatie.vervaldatum]] | [[IRG0030]] | IRG0030: Vervaldatum vullen met een datum die kleiner is dan einddatum WlzIndicatie. |
| [[Wlz indicatie.vervaldatum]] | [[IRI0009]] | IRI0009: Hoe wordt vervaldatum gevuld? |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Besluitnummer]] | [[RS006]] | RS006: Maximale waarde 999999999 (9*9) |
| [[LDT_Besluitnummer]] | [[RS042]] | RS042: Minimale waarde 1 |
| [[LDT_BurgerServicenummer]] | [[RS015]] | RS015: Maximale lengte 9 posities |
| [[LDT_BurgerServicenummer]] | [[RS037]] | RS037: Vullen met 9 cijfers. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_ZorgkantoorCode]] | [[RS011]] | RS011: Maximale lengte 4 posities |
| [[LDT_JaNee]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_SoortIndicatie]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-2/registers/indicatieregister_klassen/wlzindicatie/>
- Opgehaald: 2026-12-22
