---
type: klasse
model: bemiddelingsregister-1.1
naam: Bemiddeling
aantal-attributen: 6
sleutel-attributen:
  - bemiddelingID
  - clientID
  - wlzIndicatieID
  - verantwoordelijkZorgkantoor
  - verantwoordelijkheidIngangsdatum
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/bemiddeling/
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

# Bemiddeling

Gegevens over de verantwoordelijkheid voor het toeleiden van de cliënt naar zorg in natura, pgb of een combinatie daarvan.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Bemiddeling.bemiddelingID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Bemiddeling. |
| [[Bemiddeling.clientID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Client. |
| [[Bemiddeling.wlzIndicatieID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit WlzIndicatie. |
| [[Bemiddeling.verantwoordelijkZorgkantoor]] | [[LDT_ZorgkantoorCode]] | 1 | ja | Aanduiding van het zorgkantoor dat verantwoordelijk is voor het uitvoeren van de Wlz voor de cliënt. |
| [[Bemiddeling.verantwoordelijkheidIngangsdatum]] | [[LDT_Datum]] | 1 | ja | Eerste datum waarop het zorgkantoor verantwoordelijk is voor het uitvoeren van de Wlz voor de cliënt. * Bij de afgifte van een nieuw indicatiebesluit is dat de afgiftedatum WlzIndicatie. * Bij dossieroverdracht vanuit een ander zorgkantoor is dat de overdrachtdatum. |
| [[Bemiddeling.verantwoordelijkheidEinddatum]] | [[LDT_Datum]] | [0..1] |  | Laatste datum waarop het zorgkantoor verantwoordelijk is voor het uitvoeren van de Wlz voor de cliënt. Een verantwoordelijkheid eindigt (uiterlijk) op de einddatum WlzIndicatie. Een verantwoordelijkheid eindigt eerder * als een indicatiebesluit vervalt (door de afgifte van een nieuw indicatiebesluit of door het overlijden van de client). De verantwoordelijkheid eindigt dan op de vervaldatum WlzIndicatie. * als er sprake is van dossieroverdracht als gevolg van verhuizing van de cliënt naar een andere zorgkantoorregio. De verantwoordelijkheid eindigt dan op de dag voorafgaand aan de overdrachtdatum |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Bemiddeling | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Bemiddeling.verantwoordelijkheidEinddatum]] | [[BRG0020]] | BRG0020: VerantwoordelijkheidEinddatum vullen met een datum die groter is dan, of gelijk is aan verantwoordelijkheidIngangsdatum. |
| [[Bemiddeling.verantwoordelijkheidEinddatum]] | [[BRG0021]] | BRG0021: VerantwoordelijkheidEinddatum vullen met einddatum WlzIndicatie (leeg laten als er geen einddatum WlzIndicatie is), tenzij er voor de Bemiddeling een Overdracht is of de WlzIndicatie een vervaldatum heeft. |
| [[Bemiddeling.verantwoordelijkheidIngangsdatum]] | [[BRG0019]] | BRG0019: VerantwoordelijkheidIngangsdatum vullen met afgiftedatum WlzIndicatie, tenzij de Bemiddeling is ontstaan na dossieroverdracht vanuit een ander zorgkantoor, dan verantwoordelijkheidIngangsdatum vullen met overdrachtdatum uit die Overdracht. |
| [[Bemiddeling.verantwoordelijkZorgkantoor]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_ZorgkantoorCode]] | [[RS011]] | RS011: Maximale lengte 4 posities |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/bemiddeling/>
- Opgehaald: 2026-12-22
