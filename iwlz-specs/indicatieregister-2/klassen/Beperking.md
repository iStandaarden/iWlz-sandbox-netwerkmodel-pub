---
type: klasse
model: indicatieregister-2
naam: Beperking
aantal-attributen: 5
sleutel-attributen:
  - beperkingID
  - wlzIndicatieID
  - categorie
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-2/registers/indicatieregister_klassen/beperking/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - indicatieregister-2
  - klasse
productset-status: actief
---

# Beperking

Gegevens over beperkingen van de cliënt.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Beperking.beperkingID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Beperking. |
| [[Beperking.wlzIndicatieID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit WlzIndicatie. |
| [[Beperking.categorie]] | [[LDT_BeperkingCategorie]] | 1 | ja | Gecodeerde aanduiding van de beperking. |
| [[Beperking.duur]] | [[LDT_Duur]] | [0..1] |  | Code die aangeeft wat de verwachte duur is van de categorie beperking. |
| [[Beperking.commentaar]] | [[LDT_Commentaar]] | [0..1] |  | Vrije tekst (bijvoorbeeld toelichting) in een bericht. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Beperking | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Beperking.categorie]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Beperking.duur]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_BeperkingCategorie]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_Duur]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-2/registers/indicatieregister_klassen/beperking/>
- Opgehaald: 2026-10-23
