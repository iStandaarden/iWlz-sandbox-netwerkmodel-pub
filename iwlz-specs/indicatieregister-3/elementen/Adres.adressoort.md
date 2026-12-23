---
type: element
model: indicatieregister-3
klasse: "[[Adres]]"
attribuut: adressoort
datatype: "[[LDT_AdresSoort]]"
multipliciteit: "1"
sleutel: true
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-adres-adressoort/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - indicatieregister-3
  - element
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Adres.adressoort

Nadere typering van het adres.

## Eigenschappen

- **Klasse:** [[Adres]]
- **Datatype:** [[LDT_AdresSoort]]
- **Multipliciteit:** 1
- **Sleutel:** ja

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[IRG0029]] | IRG0029: Bij een Client moet minimaal één Adres voorkomen waarin adressoort gevuld is met 01 (BRP-adres) of 03 (Verblijfadres). |
| [[RS009]] | RS009: Maximale lengte 2 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-adres-adressoort/>
- Opgehaald: 2026-12-22
