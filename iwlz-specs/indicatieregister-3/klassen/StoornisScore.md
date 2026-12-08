---
type: klasse
model: indicatieregister-3
naam: StoornisScore
aantal-attributen: 5
sleutel-attributen:
  - stoornisScoreID
  - wlzIndicatieID
  - stoornisVraag
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/stoornisscore/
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

# StoornisScore

Scoregegevens over ziektebeeld / stoornis van de cliënt.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Stoornis score.stoornisScoreID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit StoornisScore. |
| [[Stoornis score.wlzIndicatieID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit WlzIndicatie. |
| [[Stoornis score.stoornisVraag]] | [[LDT_StoornisVraag]] | 1 | ja | Gecodeerde aanduiding van de vraag over een stoornis. |
| [[Stoornis score.stoornisScore]] | [[LDT_StoornisScore]] | 1 |  | Gecodeerde aanduiding van de score op een vraag over een stoornis. |
| [[Stoornis score.commentaar]] | [[LDT_Commentaar]] | [0..1] |  | Vrije tekst (bijvoorbeeld toelichting) in een bericht. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| StoornisScore | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Stoornis score.stoornisScore]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Stoornis score.stoornisVraag]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[LDT_StoornisScore]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_StoornisVraag]] | [[RS011]] | RS011: Maximale lengte 4 posities |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/stoornisscore/>
- Opgehaald: 2026-10-23
