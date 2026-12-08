---
type: element
model: indicatieregister-3
klasse: "[[VervallenGeldigheid]]"
attribuut: nieuwVerantwoordelijkZorgkantoor
datatype: "[[LDT_ZorgkantoorCode]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-vervallengeldigheid-nieuwverantwoordelijkzorgkantoor/
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - indicatieregister-3
  - element
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-10-23.

# Vervallen geldigheid.nieuwVerantwoordelijkZorgkantoor

Zorgkantoor dat bij de afgifte van een herindicatie op grond van het BRP-adres (of het verblijfadres) van de cliënt het verantwoordelijke zorgkantoor is.

## Eigenschappen

- **Klasse:** [[VervallenGeldigheid]]
- **Datatype:** [[LDT_ZorgkantoorCode]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[IRG0032]] | IRG0032: Als reden gevuld is met 1 (herindicatie), dan nieuwVerantwoordelijkZorgkantoor verplicht vullen, anders nieuwVerantwoordelijkZorgkantoor leeg laten. |
| [[RS011]] | RS011: Maximale lengte 4 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-vervallengeldigheid-nieuwverantwoordelijkzorgkantoor/>
- Opgehaald: 2026-10-23
