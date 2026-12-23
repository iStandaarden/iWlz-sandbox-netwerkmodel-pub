---
type: proces
model: indicatieregister-3
naam: Proces Beoordelen
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/processen/proces-beoordelen/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - indicatieregister-3
  - proces
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Proces Beoordelen

De keten van processen in de Wlz wordt opgestart op het moment dat een cliënt een aanvraag doet voor een indicatie voor Wlz-zorg. Voor bestaande cliënten kan dit ook gaan om een aanvraag voor een herindicatie.

Bij het proces Beoordelen zijn twee partijen betrokken: het CIZ dat de indicatie stelt en het zorgkantoor dat de indicatie ontvangt. Nadat een cliënt heeft aangegeven zorg nodig te hebben, bepaalt het CIZ op welke zorg de klant recht heeft. Dit wordt vastgelegd in het indicatiebesluit. Dit besluit wordt in het indicatieregister geregistreerd. Het zorgkantoor dat op grond van de regio waarin de cliënt volgens de BRP woont het verantwoordelijke zorgkantoor is ontvangt een notificatie en tegelijkertijd toegang om de indicatie te mogen raadplegen.

Daarna is het zorgkantoor geautoriseerd om de indicatie te raadplegen van die cliënt en de cliënt te bemiddelen naar passende zorg.

Heeft de cliënt geen recht op Wlz zorg dan ontvangt alleen de cliënt hier melding van.

Als het CIZ voor een cliënt een nieuw indicatiebesluit afgeeft, controleert het CIZ of er een voorgaand actief besluit is. Als dat het geval is, registreert het CIZ een vervaldatum bij het voorgaande besluit. Het zorgkantoor ontvangt hier een notificatie van.

De vervaldatum is de laatste dag waarop het voorgaande besluit nog geldig is. Dat is de dag voorafgaand aan de ingangsdatum van het nieuwe besluit. Het CIZ registreert een vervaldatum bij alle besluiten van de cliënt die op of na de ingangsdatum van het nieuwe besluit geldig zijn (met uitzondering van het nieuwe besluit zelf).

Als het CIZ vanuit de BRP een melding ontvangt over het overlijden van een cliënt, registreert het CIZ een vervaldatum bij alle besluiten van de cliënt die op of na de overlijdensdatum geldig zijn. Als vervaldatum gebruikt het CIZ de overlijdensdatum. Het zorgkantoor ontvangt hier een notificatie van.

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/processen/proces-beoordelen/>
- Opgehaald: 2026-12-22
