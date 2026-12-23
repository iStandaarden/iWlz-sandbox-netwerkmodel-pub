---
type: element
model: bemiddelingsregister-1.1
klasse: "[[Overdracht]]"
attribuut: overdrachtdatum
datatype: "[[LDT_Datum]]"
multipliciteit: "1"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-overdracht-overdrachtdatum/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - element
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Overdracht.overdrachtdatum

Datum waarop het dossier van de cliënt wordt overgedragen aan het nieuwe zorgkantoor. Dit is de eerste dag waarop het nieuwe zorgkantoor verantwoordelijk is voor de client.

## Eigenschappen

- **Klasse:** [[Overdracht]]
- **Datatype:** [[LDT_Datum]]
- **Multipliciteit:** 1

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[BRG0042]] | BRG0042: Overdrachtdatum vullen met een datum die groter is dan vaststellingMoment van de Overdracht. |
| [[BRG0043]] | BRG0043: Als Bemiddeling een Bemiddelingspecificatie bevat waarvan de leveringsvorm gevuld is met 2 (Persoonsgebonden budget (PGB)), dan overdrachtdatum vullen met 1 januari. |
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-overdracht-overdrachtdatum/>
- Opgehaald: 2026-12-22
