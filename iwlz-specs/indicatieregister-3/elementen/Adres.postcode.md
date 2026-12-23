---
type: element
model: indicatieregister-3
klasse: "[[Adres]]"
attribuut: postcode
datatype: "[[LDT_Postcode]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-adres-postcode/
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

# Adres.postcode

Aanduiding van de (inter)nationale postcode. Dit veld is geschikt voor zowel de Nederlandse als niet-Nederlandse postcodes.

## Eigenschappen

- **Klasse:** [[Adres]]
- **Datatype:** [[LDT_Postcode]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[GGR0011]] | GGR0011: Als adressoort gevuld is met 01 (BRP-adres) of 03 (Verblijfadres), dan postcode verplicht vullen. |
| [[RS014]] | RS014: Maximale lengte 8 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-adres-postcode/>
- Opgehaald: 2026-12-22
