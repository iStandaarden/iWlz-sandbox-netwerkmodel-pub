---
type: datatype
model: indicatieregister-3
naam: LDT_UUID
primitive: String
codelijst: null
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/datatypen/ldt_uuid/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - indicatieregister-3
  - datatype
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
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
- [[Contact persoon.contactPersoonID]] — Technische sleutel van de entiteit ContactPersoon.
- [[Contact persoon.clientID]] — Technische sleutel van de entiteit Client.
- [[Contactgegevens.contactgegevensID]] — Technische sleutel van de entiteit Contactgegevens.
- [[Contactgegevens.clientID]] — Technische sleutel van de entiteit Client.
- [[Contactgegevens.contactPersoonID]] — Technische sleutel van de entiteit ContactPersoon.
- [[Telefoon.telefoonID]] — Technische sleutel van de entiteit Telefoon.
- [[Telefoon.contactgegevensID]] — Technische sleutel van de entiteit Contactgegevens.
- [[Adres.adresID]] — Technische sleutel van de entiteit Adres.
- [[Adres.contactgegevensID]] — Technische sleutel van de entiteit Contactgegevens.
- [[Email.emailID]] — Technische sleutel van de entiteit Email.
- [[Email.contactgegevensID]] — Technische sleutel van de entiteit Contactgegevens.
- [[Wlz indicatie.wlzIndicatieID]] — Technische sleutel van de entiteit WlzIndicatie.
- [[Wlz indicatie.clientID]] — Technische sleutel van de entiteit Client.
- [[Beperking score.beperkingScoreID]] — Technische sleutel van de entiteit BeperkingScore.
- [[Beperking score.beperkingID]] — Technische sleutel van de entiteit Beperking.
- [[Grondslag.grondslagID]] — Technische sleutel van de entiteit Grondslag.
- [[Grondslag.wlzIndicatieID]] — Technische sleutel van de entiteit WlzIndicatie.
- [[Stoornis score.stoornisScoreID]] — Technische sleutel van de entiteit StoornisScore.
- [[Stoornis score.wlzIndicatieID]] — Technische sleutel van de entiteit WlzIndicatie.
- [[Beperking.beperkingID]] — Technische sleutel van de entiteit Beperking.
- [[Beperking.wlzIndicatieID]] — Technische sleutel van de entiteit WlzIndicatie.
- [[Geindiceerd zorgzwaartepakket.geindiceerdZorgzwaartepakketID]] — Technische sleutel van de entiteit GeindiceerdZorgzwaartepakket.
- [[Geindiceerd zorgzwaartepakket.wlzIndicatieID]] — Technische sleutel van de entiteit WlzIndicatie.
- [[Stoornis.stoornisID]] — Technische sleutel van de entiteit Stoornis.
- [[Stoornis.wlzIndicatieID]] — Technische sleutel van de entiteit WlzIndicatie.
- [[Wzd.wzdID]] — Technische sleutel van de entiteit Wzd.
- [[Wzd.wlzIndicatieID]] — Technische sleutel van de entiteit WlzIndicatie.
- [[Vervallen geldigheid.vervallenGeldigheidID]] — Technische sleutel van de entiteit VervallenGeldigheid.
- [[Vervallen geldigheid.wlzIndicatieID]] — Technische sleutel van de entiteit WlzIndicatie.

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-3/datatypen/ldt_uuid/>
- Opgehaald: 2026-12-22
