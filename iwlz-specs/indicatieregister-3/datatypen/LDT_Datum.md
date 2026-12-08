---
type: datatype
model: indicatieregister-3
naam: LDT_Datum
primitive: Date
codelijst: null
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/datatypen/ldt_datum/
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

# LDT_Datum

Datum.

## Eigenschappen

- **Primitive:** Date

## Regels

| Regel | Titel |
|-------|-------|
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Wordt gebruikt in

- [[Client.geboortedatum]] — Geboortedatum van de cliënt of relatie.
- [[Contact persoon.geboortedatum]] — Geboortedatum van de cliënt of relatie.
- [[Contact persoon.ingangsdatum]] — De datum die aangeeft vanaf welke datum de contactpersoon geldig is.
- [[Contact persoon.einddatum]] — De datum die aangeeft tot en met welke datum de contactpersoon geldig is.
- [[Telefoon.ingangsdatum]] — De datum die aangeeft vanaf welke datum het telefoonnummer geldig is.
- [[Telefoon.einddatum]] — De datum die aangeeft tot en met welke datum het telefoonnummer geldig is.
- [[Adres.ingangsdatum]] — De datum die aangeeft vanaf welke datum het adres geldig is.
- [[Adres.einddatum]] — De datum die aangeeft tot en met welke datum het adres geldig is.
- [[Email.ingangsdatum]] — De datum die aangeeft vanaf welke datum het emailadres geldig is.
- [[Email.einddatum]] — De datum die aangeeft tot en met welke datum het emailadres geldig is.
- [[Wlz indicatie.afgiftedatum]] — De datum waarop het indicatiebesluit is afgegeven.
- [[Wlz indicatie.ingangsdatum]] — De datum die aangeeft vanaf welke datum het indicatiebesluit rechtsgeldig is.
- [[Wlz indicatie.einddatum]] — Datum die aangeeft tot en met welke datum het indicatiebesluit rechtsgeldig is.
- [[Geindiceerd zorgzwaartepakket.ingangsdatum]] — De datum die aangeeft vanaf welke datum de geïndiceerde zorgeenheid rechtsgeldig is.
- [[Geindiceerd zorgzwaartepakket.einddatum]] — De datum die aangeeft tot en met welke datum de geïndiceerde zorgeenheid rechtsgeldig is.
- [[Wzd.ingangsdatum]] — De datum die aangeeft vanaf welke datum de artikel 21-verklaring rechtsgeldig is
- [[Wzd.einddatum]] — De datum die aangeeft tot en met welke datum de artikel 21-verklaring rechtsgeldig is.
- [[Vervallen geldigheid.vervaldatum]] — Datum waarop de rechtsgeldigheid van een indicatiebesluit vervalt als gevolg van de afgifte van een nieuw indicatiebesluit of het overlijden van de cliënt. De vervaldatum is de laatste dag waarop het indicatiebesluit nog geldig is.

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/datatypen/ldt_datum/>
- Opgehaald: 2026-10-23
