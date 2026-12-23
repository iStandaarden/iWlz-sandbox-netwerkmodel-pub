---
type: element
model: bemiddelingsregister-1.1
klasse: "[[Overdrachtspecificatie]]"
attribuut: leveringsstatusClassificatie
datatype: "[[LDT_LeveringsstatusClassificatie]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-overdrachtspecificatie-leveringsstatusclassificatie/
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

# Overdrachtspecificatie.leveringsstatusClassificatie

Aanduiding van een nadere classificatie van de leveringsstatus; geeft duidelijker beeld van de situatie van de cliënt (wens van de klant en noodzaak tot plaatsing) en biedt meer inzicht in de wachtlijsten.

## Eigenschappen

- **Klasse:** [[Overdrachtspecificatie]]
- **Datatype:** [[LDT_LeveringsstatusClassificatie]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[BRG0044]] | BRG0044: LeveringsstatusClassificatie vullen met een waarde die hoort bij de waarde van leveringsstatus. |
| [[BRG0045]] | BRG0045 Als leveringsstatus de waarde 2 (Wacht op voorkeur), 3 (Wacht uit voorzorg), 6 (urgent plaatsen) of 7 (Actief plaatsen) heeft, dan leveringsstatusClassificatie verplicht vullen, anders leveringsstatusClassificatie leeg laten. |
| [[RS009]] | RS009: Maximale lengte 2 posities |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-overdrachtspecificatie-leveringsstatusclassificatie/>
- Opgehaald: 2026-12-22
