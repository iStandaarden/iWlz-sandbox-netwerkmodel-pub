---
type: klasse
model: indicatieregister-2
naam: Contactgegevens
aantal-attributen: 3
sleutel-attributen:
  - contactgegevensID
  - clientID
  - contactPersoonID
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-2/registers/indicatieregister_klassen/contactgegevens/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - indicatieregister-2
  - klasse
productset-status: actief
---

# Contactgegevens

n.v.t

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Contactgegevens.contactgegevensID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Contactgegevens |
| [[Contactgegevens.clientID]] | [[LDT_UUID]] | [0..1] | ja | Technische sleutel van de entiteit cliënt. |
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

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-2/registers/indicatieregister_klassen/contactgegevens/>
- Opgehaald: 2026-12-22
