---
type: element
model: bemiddelingsregister-1.1
klasse: "[[Contactpersoon]]"
attribuut: geboortedatum
datatype: "[[LDT_Datum]]"
multipliciteit: "[0..1]"
sleutel: false
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-contactpersoon-geboortedatum/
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

# Contactpersoon.geboortedatum

Geboortedatum van de contactpersoon.

## Eigenschappen

- **Klasse:** [[Contactpersoon]]
- **Datatype:** [[LDT_Datum]]
- **Multipliciteit:** [0..1]

## Regels op element en datatype

| Regel | Titel |
|-------|-------|
| [[BRI0003]] | BRI0003: Hoe moet worden omgegaan met een geboortedatum? |
| [[GGR0008]] | GGR0008: Als soortRelatie gevuld is met 12 (Partner/echtgeno(o)t(e)), dan geboortedatum verplicht vullen. |
| [[GGR0010]] | GGR0010: Geboortedatum vullen met een datum die niet meer dan 120 jaar voor de datum van registratie ligt, tenzij geboortedatum onbekend is. |
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/elementen/bemiddelingsregister-contactpersoon-geboortedatum/>
- Opgehaald: 2026-12-22
