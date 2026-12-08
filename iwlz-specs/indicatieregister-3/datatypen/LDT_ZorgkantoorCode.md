---
type: datatype
model: indicatieregister-3
naam: LDT_ZorgkantoorCode
primitive: String
codelijst: "COD001 : Zorgkantoor"
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/datatypen/ldt_zorgkantoorcode/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - indicatieregister-3
  - datatype
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-10-23.

# LDT_ZorgkantoorCode

Identificatie van het Zorgkantoor, verantwoordelijk voor het uitvoeren van de Wlz.

## Eigenschappen

- **Primitive:** String
- **Codelijst:** COD001 : Zorgkantoor

## Regels

| Regel | Titel |
|-------|-------|
| [[RS011]] | RS011: Maximale lengte 4 posities |

## Wordt gebruikt in

- [[Wlz indicatie.initieelVerantwoordelijkZorgkantoor]] — Zorgkantoor dat bij de afgifte van het Wlz-indicatiebesluit op grond van het BRP-adres (of het verblijfadres) van de cliënt het verantwoordelijke zorgkantoor is.
- [[Vervallen geldigheid.nieuwVerantwoordelijkZorgkantoor]] — Zorgkantoor dat bij de afgifte van een herindicatie op grond van het BRP-adres (of het verblijfadres) van de cliënt het verantwoordelijke zorgkantoor is.

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/datatypen/ldt_zorgkantoorcode/>
- Opgehaald: 2026-10-23
