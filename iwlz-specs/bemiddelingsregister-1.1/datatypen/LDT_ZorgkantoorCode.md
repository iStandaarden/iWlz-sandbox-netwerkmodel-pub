---
type: datatype
model: bemiddelingsregister-1.1
naam: LDT_ZorgkantoorCode
primitive: String
codelijst: "COD001 : Zorgkantoor"
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/datatypen/ldt_zorgkantoorcode/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - datatype
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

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

- [[Bemiddeling.verantwoordelijkZorgkantoor]] — Aanduiding van het zorgkantoor dat verantwoordelijk is voor het uitvoeren van de Wlz voor de cliënt.
- [[Bemiddelingspecificatie.uitvoerendZorgkantoor]] — Aanduiding van het zorgkantoor waarmee de instelling die de zorg levert of gaat leveren een contract heeft. Bij pgb: aanduiding van het zorgkantoor dat het persoonsgebonden budget heeft toegekend. N.B. Bij pgb is het verantwoordelijke zorgkantoor meestal ook het uitvoerende zorgkantoor.
- [[Overdracht.verantwoordelijkZorgkantoor]] — Aanduiding van het nieuwe zorgkantoor dat vanaf de overdracht verantwoordelijk is voor het uitvoeren van de Wlz voor de cliënt.

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/datatypen/ldt_zorgkantoorcode/>
- Opgehaald: 2026-12-22
