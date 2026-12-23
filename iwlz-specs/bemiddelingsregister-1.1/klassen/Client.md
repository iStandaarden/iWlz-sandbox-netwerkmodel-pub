---
type: klasse
model: bemiddelingsregister-1.1
naam: Client
aantal-attributen: 6
sleutel-attributen:
  - clientID
  - bsn
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/client/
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

# Client

Persoon met een Wlz-indicatie voor wie een bemiddeling is vastgelegd.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Client.clientID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Client. |
| [[Client.bsn]] | [[LDT_BurgerServicenummer]] | 1 | ja | Burgerservicenummer van de cliënt. |
| [[Client.leefeenheid]] | [[LDT_Leefeenheid]] | [0..1] |  | Aanduiding van de woonsituatie en / of de samenstelling van het huishouden van de cliënt. |
| [[Client.huisarts]] | [[LDT_AgbCode]] | [0..1] |  | Aanduiding van de huisarts van de cliënt. |
| [[Client.communicatievorm]] | [[LDT_Communicatievorm]] | [0..1] |  | Aanduiding van de bijzondere vorm van communicatie die gebruikt moet worden om met de cliënt te communiceren. |
| [[Client.taal]] | [[LDT_Taal]] | [0..1] |  | Taal waarin met de cliënt wordt gecommuniceerd. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Client | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Client.bsn]] | [[GGR0001]] | GGR0001: Bsn vullen met een nummer dat voldoet aan de 11-proef. |
| [[Client.communicatievorm]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Client.huisarts]] | [[GGR0002]] | GGR0002: De eerste twee posities van huisarts vullen met 01 (Huisartsen). |
| [[Client.leefeenheid]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Client.taal]] | [[GGR0003]] | GGR0003: Als communicatievorm gevuld is met 1 (Tolk taal), dan taal verplicht vullen, anders taal leeg laten. |
| [[LDT_BurgerServicenummer]] | [[RS015]] | RS015: Maximale lengte 9 posities |
| [[LDT_BurgerServicenummer]] | [[RS037]] | RS037: Vullen met 9 cijfers. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Communicatievorm]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_AgbCode]] | [[RS014]] | RS014: Maximale lengte 8 posities |
| [[LDT_AgbCode]] | [[RS036]] | RS036: Vullen met 8 cijfers. |
| [[LDT_Leefeenheid]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_Taal]] | [[RS021]] | RS021: Maximale lengte 25 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/client/>
- Opgehaald: 2026-12-22
