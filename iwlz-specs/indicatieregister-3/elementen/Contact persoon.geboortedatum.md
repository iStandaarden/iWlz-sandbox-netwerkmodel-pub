---
type: element
model: indicatieregister-3
klasse: "[[ContactPersoon]]"
attribuut: geboortedatum
datatype: "[[LDT_Datum]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-contactpersoon-geboortedatum/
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

# Contact persoon.geboortedatum

Geboortedatum van de cliënt of relatie.

## Eigenschappen

- **Klasse:** [[ContactPersoon]]
- **Datatype:** [[LDT_Datum]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[GGR0008]] | GGR0008: Als soortRelatie gevuld is met 12 (Partner/echtgeno(o)t(e)), dan geboortedatum verplicht vullen. |
| [[GGR0010]] | GGR0010: Geboortedatum vullen met een datum die niet meer dan 120 jaar voor de datum van registratie ligt, tenzij geboortedatum onbekend is. |
| [[IRI0003]] | IRI0003: Hoe moet worden omgegaan met een geboortedatum? |
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/elementen/indicatieregister-contactpersoon-geboortedatum/>
- Opgehaald: 2026-10-23
