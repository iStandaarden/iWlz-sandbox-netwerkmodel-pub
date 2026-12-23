---
type: klasse
model: indicatieregister-3
naam: Contactgegevens
aantal-attributen: 3
sleutel-attributen:
  - contactgegevensID
  - clientID
  - contactPersoonID
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/contactgegevens/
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

# Contactgegevens

n.v.t

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Contactgegevens.contactgegevensID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Contactgegevens. |
| [[Contactgegevens.clientID]] | [[LDT_UUID]] | [0..1] | ja | Technische sleutel van de entiteit Client. |
| [[Contactgegevens.contactPersoonID]] | [[LDT_UUID]] | [0..1] | ja | Technische sleutel van de entiteit ContactPersoon. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Contactgegevens | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| Contactgegevens | [[IRG0033]] | IRG0033: Contactgegevens moeten een clientID of een contactPersoonID bevatten. Beide is niet toegestaan. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/contactgegevens/>
- Opgehaald: 2026-12-22
