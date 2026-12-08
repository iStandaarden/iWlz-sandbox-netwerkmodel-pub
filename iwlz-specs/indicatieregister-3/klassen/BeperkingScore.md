---
type: klasse
model: indicatieregister-3
naam: BeperkingScore
aantal-attributen: 5
sleutel-attributen:
  - beperkingScoreID
  - beperkingID
  - beperkingVraag
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/beperkingscore/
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

# BeperkingScore

Scoregegevens over de beperkingen van de cliënt.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Beperking score.beperkingScoreID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit BeperkingScore. |
| [[Beperking score.beperkingID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Beperking. |
| [[Beperking score.beperkingVraag]] | [[LDT_BeperkingVraag]] | 1 | ja | Gecodeerde aanduiding van de vraag over beperking. |
| [[Beperking score.beperkingScore]] | [[LDT_BeperkingScore]] | 1 |  | Gecodeerde aanduiding van de score op een vraag over een beperking. |
| [[Beperking score.commentaar]] | [[LDT_Commentaar]] | [0..1] |  | Vrije tekst (bijvoorbeeld toelichting) in een bericht. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| BeperkingScore | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Beperking score.beperkingScore]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Beperking score.beperkingVraag]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_BeperkingScore]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_BeperkingVraag]] | [[RS011]] | RS011: Maximale lengte 4 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/beperkingscore/>
- Opgehaald: 2026-10-23
