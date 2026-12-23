---
type: klasse
model: leveringsregister-1
naam: Client
aantal-attributen: 2
sleutel-attributen:
  - clientID
  - bsn
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/client/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - klasse
productset-status: actief
---

# Client

Persoon met een toewijzing voor zorg of ondersteuning vanuit de Wlz, Wmo of Jw voor wie een levering is vastgelegd.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Client.clientID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Client. |
| [[Client.bsn]] | [[LDT_BurgerServicenummer]] | 1 | ja | Burgerservicenummer van de cliënt. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Client | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Client.bsn]] | [[GGR0001]] | GGR0001: Het bsn moet voldoen aan de 11-proef. |
| [[LDT_BurgerServicenummer]] | [[RS015]] | RS015: Maximale lengte 9 posities |
| [[LDT_BurgerServicenummer]] | [[RS037]] | RS037: Vullen met 9 cijfers. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/client/>
- Opgehaald: 2026-12-22
