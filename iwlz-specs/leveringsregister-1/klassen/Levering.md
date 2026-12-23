---
type: klasse
model: leveringsregister-1
naam: Levering
aantal-attributen: 3
sleutel-attributen:
  - leveringID
  - clientID
  - bemiddelingspecificatieID
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/levering/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - klasse
productset-status: actief
---

# Levering

Gegevens over de levering van zorg of ondersteuning en over verzoeken voor toewijzingen voor het leveren van zorg of ondersteuning.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Levering.leveringID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Levering. |
| [[Levering.clientID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Client. |
| [[Levering.bemiddelingspecificatieID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Bemiddelingspecificatie. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Levering | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| Levering | [[LRG0001]] | LRG0001: De Levering moet binnen de geldigheidsduur van de Bemiddelingspecificatie vallen. |
| Levering | [[LRG0002]] | LRG0002: Binnen een Levering moet iedere volgende Leveringperiode, volgende Uitstelperiode of volgend Afstel precies aansluiten op de daaraan voorafgaande periode. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/registers/leveringsregister_klassen/levering/>
- Opgehaald: 2026-12-22
