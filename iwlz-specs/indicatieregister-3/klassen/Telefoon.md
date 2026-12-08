---
type: klasse
model: indicatieregister-3
naam: Telefoon
aantal-attributen: 6
sleutel-attributen:
  - telefoonID
  - contactgegevensID
  - telefoonnummer
  - ingangsdatum
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/telefoon/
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

# Telefoon

n.v.t

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Telefoon.telefoonID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Telefoon. |
| [[Telefoon.contactgegevensID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Contactgegevens. |
| [[Telefoon.landnummer]] | [[LDT_Landnummer]] | [0..1] |  | Het telefoonnummer van een land, vanuit Nederland benaderd. |
| [[Telefoon.telefoonnummer]] | [[LDT_Telefoonnummer]] | 1 | ja | Het telefoonnummer waarop de cliënt of contactpersoon van de cliënt te bereiken is. |
| [[Telefoon.ingangsdatum]] | [[LDT_Datum]] | 1 | ja | De datum die aangeeft vanaf welke datum het telefoonnummer geldig is. |
| [[Telefoon.einddatum]] | [[LDT_Datum]] | [0..1] |  | De datum die aangeeft tot en met welke datum het telefoonnummer geldig is. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Telefoon | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| Telefoon | [[IRG0023]] | IRG0023: Van een ContactPersoon moet een Telefoonnummer en/of Adres worden geregistreerd. |
| [[Telefoon.einddatum]] | [[GGR0013]] | GGR0013: Einddatum vullen met een datum die groter is dan, of gelijk is aan ingangsdatum. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Landnummer]] | [[RS011]] | RS011: Maximale lengte 4 posities |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Telefoonnummer]] | [[RS018]] | RS018: Maximale lengte 15 posities |
| [[LDT_Telefoonnummer]] | [[RS046]] | RS046: Aaneengesloten vullen met cijfers. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/telefoon/>
- Opgehaald: 2026-10-23
