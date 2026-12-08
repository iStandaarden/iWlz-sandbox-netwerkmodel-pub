---
type: klasse
model: indicatieregister-3
naam: Email
aantal-attributen: 5
sleutel-attributen:
  - emailID
  - contactgegevensID
  - emailadres
  - ingangsdatum
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/email/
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

# Email

n.v.t

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Email.emailID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Email. |
| [[Email.contactgegevensID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Contactgegevens. |
| [[Email.emailadres]] | [[LDT_Emailadres]] | 1 | ja | n.v.t. |
| [[Email.ingangsdatum]] | [[LDT_Datum]] | 1 | ja | De datum die aangeeft vanaf welke datum het emailadres geldig is. |
| [[Email.einddatum]] | [[LDT_Datum]] | [0..1] |  | De datum die aangeeft tot en met welke datum het emailadres geldig is. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Email | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Email.einddatum]] | [[GGR0013]] | GGR0013: Einddatum vullen met een datum die groter is dan, of gelijk is aan ingangsdatum. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_Emailadres]] | [[RS026]] | RS026: Maximale lengte 80 posities |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/email/>
- Opgehaald: 2026-10-23
