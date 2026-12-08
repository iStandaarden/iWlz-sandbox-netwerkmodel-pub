---
type: klasse
model: indicatieregister-3
naam: Stoornis
aantal-attributen: 8
sleutel-attributen:
  - stoornisID
  - wlzIndicatieID
  - grondslag
  - diagnoseCodelijst
  - ziektebeeldStoornis
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/stoornis/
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

# Stoornis

Diagnostische gegevens m.b.t. ziektebeeld en/of stoornis van de cliënt.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Stoornis.stoornisID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Stoornis. |
| [[Stoornis.wlzIndicatieID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit WlzIndicatie. |
| [[Stoornis.grondslag]] | [[LDT_Grondslag]] | 1 | ja | Codering die aangeeft wat ten grondslag ligt aan de zorg. |
| [[Stoornis.diagnoseCodelijst]] | [[LDT_DiagnoseCodelijst]] | 1 | ja | Code die aangeeft welke diagnosecodelijst gebruikt is, met aanduiding van de oorsprong van de codes en/of de beheerder ervan. |
| [[Stoornis.diagnoseSubcodelijst]] | [[LDT_DiagnoseSubcodelijst]] | [0..1] |  | Code die aangeeft welke subcode van een diagnosecodelijst gebruikt is. |
| [[Stoornis.ziektebeeldStoornis]] | [[LDT_StoornisCode]] | 1 | ja | Code die het ziektebeeld of de stoornis van een cliënt identificeert. |
| [[Stoornis.prognose]] | [[LDT_Prognose]] | [0..1] |  | Aanduiding welke prognose er is inzake het ziektebeeld of de stoornis. |
| [[Stoornis.commentaar]] | [[LDT_Commentaar]] | [0..1] |  | Vrije tekst (bijvoorbeeld toelichting) in een bericht. |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Stoornis | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| Stoornis | [[IRI0004]] | IRI0004: Hoe gebruik ik de diagnosecodelijsten om ziektebeeld en stoornisgegevens vast te leggen? |
| [[Stoornis.diagnoseCodelijst]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Stoornis.diagnoseSubcodelijst]] | [[IRG0012]] | IRG0012: DiagnoseSubcodelijst vullen conform opgegeven diagnoseCodelijst. |
| [[Stoornis.grondslag]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Stoornis.prognose]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[Stoornis.ziektebeeldStoornis]] | [[IRG0011]] | IRG0011: ZiektebeeldStoornis vullen conform opgegeven codelijst. |
| [[LDT_DiagnoseCodelijst]] | [[RS010]] | RS010: Maximale lengte 3 posities |
| [[LDT_DiagnoseSubcodelijst]] | [[RS009]] | RS009: Maximale lengte 2 posities |
| [[LDT_Grondslag]] | [[RS009]] | RS009: Maximale lengte 2 posities |
| [[LDT_Prognose]] | [[RS008]] | RS008: Maximale lengte 1 positie |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_StoornisCode]] | [[RS014]] | RS014: Maximale lengte 8 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/registers/indicatieregister_klassen/stoornis/>
- Opgehaald: 2026-10-23
