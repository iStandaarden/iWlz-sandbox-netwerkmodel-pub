---
type: element
model: indicatieregister-3
klasse: "[[VervallenGeldigheid]]"
attribuut: vaststellingMoment
datatype: "[[LDT_DatumTijd]]"
multipliciteit: "1"
sleutel: true
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-vervallengeldigheid-vaststellingmoment/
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

# Vervallen geldigheid.vaststellingMoment

Datum en tijdstip waarop het CIZ de vervaldatum van het indicatiebesluit heeft vastgesteld.

## Eigenschappen

- **Klasse:** [[VervallenGeldigheid]]
- **Datatype:** [[LDT_DatumTijd]]
- **Multipliciteit:** 1
- **Sleutel:** ja

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[GGR0018]] | GGR0018: VaststellingMoment mag niet in de toekomst liggen. |
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-vervallengeldigheid-vaststellingmoment/>
- Opgehaald: 2026-12-22
