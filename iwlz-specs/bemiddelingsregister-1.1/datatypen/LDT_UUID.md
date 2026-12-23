---
type: datatype
model: bemiddelingsregister-1.1
naam: LDT_UUID
primitive: String
codelijst: null
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/datatypen/ldt_uuid/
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

# LDT_UUID

Universeel Unieke Identificatie.

## Eigenschappen

- **Primitive:** String

## Regels

| Regel | Titel |
|-------|-------|
| [[RS024]] | RS024: Maximale lengte 36 posities |
| [[RS038]] | RS038: Vullen met UUID versie 4. |

## Wordt gebruikt in

- [[Client.clientID]] — Technische sleutel van de entiteit Client.
- [[Bemiddeling.bemiddelingID]] — Technische sleutel van de entiteit Bemiddeling.
- [[Bemiddeling.clientID]] — Technische sleutel van de entiteit Client.
- [[Bemiddeling.wlzIndicatieID]] — Technische sleutel van de entiteit WlzIndicatie.
- [[Bemiddelingspecificatie.bemiddelingspecificatieID]] — Technische sleutel van de entiteit Bemiddelingspecificatie.
- [[Bemiddelingspecificatie.bemiddelingID]] — Technische sleutel van de entiteit Bemiddeling.
- [[Overdrachtspecificatie.overdrachtspecificatieID]] — Technische sleutel van de entiteit Overdrachtspecificatie.
- [[Overdrachtspecificatie.bemiddelingspecificatieID]] — Technische sleutel van de entiteit Bemiddelingspecificatie.
- [[Overdrachtspecificatie.overdrachtID]] — Technische sleutel van de entiteit Overdracht.
- [[Overdracht.overdrachtID]] — Technische sleutel van de entiteit Overdracht.
- [[Overdracht.bemiddelingID]] — Technische sleutel van de entiteit Bemiddeling.
- [[Regiehouder.regiehouderID]] — Technische sleutel van de entiteit Regiehouder.
- [[Regiehouder.bemiddelingID]] — Technische sleutel van de entiteit Bemiddeling.
- [[Contactgegevens.contactgegevensID]] — Technische sleutel van de entiteit Contactgegevens.
- [[Contactgegevens.clientID]] — Technische sleutel van de entiteit Client.
- [[Contactgegevens.contactpersoonID]] — Technische sleutel van de entiteit Contactpersoon.
- [[Contactpersoon.contactpersoonID]] — Technische sleutel van de entiteit Contactpersoon.
- [[Contactpersoon.clientID]] — Technische sleutel van de entiteit Client.

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/datatypen/ldt_uuid/>
- Opgehaald: 2026-12-22
