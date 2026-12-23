---
type: datatype
model: bemiddelingsregister-1.1
naam: LDT_Datum
primitive: Date
codelijst: null
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/datatypen/ldt_datum/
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

# LDT_Datum

Datum.

## Eigenschappen

- **Primitive:** Date

## Regels

| Regel | Titel |
|-------|-------|
| [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Wordt gebruikt in

- [[Bemiddeling.verantwoordelijkheidIngangsdatum]] — Eerste datum waarop het zorgkantoor verantwoordelijk is voor het uitvoeren van de Wlz voor de cliënt. * Bij de afgifte van een nieuw indicatiebesluit is dat de afgiftedatum WlzIndicatie. * Bij dossieroverdracht vanuit een ander zorgkantoor is dat de overdrachtdatum.
- [[Bemiddeling.verantwoordelijkheidEinddatum]] — Laatste datum waarop het zorgkantoor verantwoordelijk is voor het uitvoeren van de Wlz voor de cliënt. Een verantwoordelijkheid eindigt (uiterlijk) op de einddatum WlzIndicatie. Een verantwoordelijkheid eindigt eerder * als een indicatiebesluit vervalt (door de afgifte van een nieuw indicatiebesluit of door het overlijden van de client). De verantwoordelijkheid eindigt dan op de vervaldatum WlzIndicatie. * als er sprake is van dossieroverdracht als gevolg van verhuizing van de cliënt naar een andere zorgkantoorregio. De verantwoordelijkheid eindigt dan op de dag voorafgaand aan de overdrachtdatum
- [[Bemiddelingspecificatie.toewijzingIngangsdatum]] — Eerste datum waarop de toegewezen zorg geleverd mag worden of het persoonsgebonden budget aangesproken mag worden.
- [[Bemiddelingspecificatie.toewijzingEinddatum]] — Laatste datum waarop de toegewezen zorg geleverd mag worden of het persoonsgebonden budget aangesproken mag worden.
- [[Overdrachtspecificatie.oorspronkelijkeToewijzingEinddatum]] — Einddatum die de oorspronkelijke toewijzing had voordat deze als gevolg van de overdracht naar het andere zorgkantoor werd ingetrokken.
- [[Overdracht.overdrachtdatum]] — Datum waarop het dossier van de cliënt wordt overgedragen aan het nieuwe zorgkantoor. Dit is de eerste dag waarop het nieuwe zorgkantoor verantwoordelijk is voor de client.
- [[Overdracht.verhuisdatum]] — Ingangsdatum van het nieuwe adres van de cliënt zoals vastgelegd in de Basis Registratie Personen (BRP).
- [[Regiehouder.ingangsdatum]] — Eerste datum waarop de instelling de geselecteerde regierol heeft.
- [[Regiehouder.einddatum]] — Laatste datum waarop de instelling de geselecteerde regierol heeft.
- [[Contactgegevens.ingangsdatum]] — Eerste datum waarop de contactgegevens geldig zijn.
- [[Contactgegevens.einddatum]] — Laatste datum waarop de contactgegevens geldig zijn.
- [[Contactpersoon.geboortedatum]] — Geboortedatum van de contactpersoon.
- [[Contactpersoon.ingangsdatum]] — Eerste datum waarop de contactpersoon benaderd kan worden.
- [[Contactpersoon.einddatum]] — Laatste datum waarop de contactpersoon benaderd kan worden.

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/datatypen/ldt_datum/>
- Opgehaald: 2026-12-22
