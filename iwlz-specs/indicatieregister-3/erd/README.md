---
type: erd
model: indicatieregister-3
titel: Entiteit-relatiediagram indicatieregister-3
aantal-klassen: 15
aantal-relaties: 15
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - indicatieregister-3
  - erd
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-10-23.

# indicatieregister-3 — ERD

## Mermaid (afgeleid uit klasse-attributen)

```mermaid
erDiagram
  Contactgegevens ||--o{ Adres : "contactgegevensID"
  WlzIndicatie ||--o{ Beperking : "wlzIndicatieID"
  Beperking ||--o{ BeperkingScore : "beperkingID"
  Client |o--o{ Contactgegevens : "clientID"
  ContactPersoon |o--o{ Contactgegevens : "contactPersoonID"
  Client ||--o{ ContactPersoon : "clientID"
  Contactgegevens ||--o{ Email : "contactgegevensID"
  WlzIndicatie ||--o{ GeindiceerdZorgzwaartepakket : "wlzIndicatieID"
  WlzIndicatie ||--o{ Grondslag : "wlzIndicatieID"
  WlzIndicatie ||--o{ Stoornis : "wlzIndicatieID"
  WlzIndicatie ||--o{ StoornisScore : "wlzIndicatieID"
  Contactgegevens ||--o{ Telefoon : "contactgegevensID"
  WlzIndicatie ||--o{ VervallenGeldigheid : "wlzIndicatieID"
  Client ||--o{ WlzIndicatie : "clientID"
  WlzIndicatie ||--o{ Wzd : "wlzIndicatieID"
```

## Klassen

| Klasse | # Attributen | Documentatie |
|--------|--------------|--------------|
| [[Adres]] | 13 | n.v.t |
| [[Beperking]] | 5 | Gegevens over beperkingen van de cliënt. |
| [[BeperkingScore]] | 5 | Scoregegevens over de beperkingen van de cliënt. |
| [[Client]] | 20 | Persoonsgegevens van de cliënt. |
| [[Contactgegevens]] | 3 | n.v.t |
| [[ContactPersoon]] | 20 | Persoonsgegevens van de relatie van de cliënt. |
| [[Email]] | 5 | n.v.t |
| [[GeindiceerdZorgzwaartepakket]] | 9 | Gegevens over een geïndiceerd zorgzwaartepakket. |
| [[Grondslag]] | 4 | De verzameling van gecodeerde aanduidingen die aangeven wat ten grondslag ligt aan het indicatiebesluit. |
| [[Stoornis]] | 8 | Diagnostische gegevens m.b.t. ziektebeeld en/of stoornis van de cliënt. |
| [[StoornisScore]] | 5 | Scoregegevens over ziektebeeld / stoornis van de cliënt. |
| [[Telefoon]] | 6 | n.v.t |
| [[VervallenGeldigheid]] | 6 | Vervaldatum van het indicatiebesluit en de datum waarop de vervaldatum is vastgesteld. |
| [[WlzIndicatie]] | 11 | De indicatie bevat de indicatiebesluitgegevens van de cliënt. |
| [[Wzd]] | 5 | n.v.t |

## Relaties

| Van | Naar | Via | Multipliciteit |
|-----|------|-----|----------------|
| [[Adres]] | [[Contactgegevens]] | contactgegevensID | 1 |
| [[Beperking]] | [[WlzIndicatie]] | wlzIndicatieID | 1 |
| [[BeperkingScore]] | [[Beperking]] | beperkingID | 1 |
| [[Contactgegevens]] | [[Client]] | clientID | [0..1] |
| [[Contactgegevens]] | [[ContactPersoon]] | contactPersoonID | [0..1] |
| [[ContactPersoon]] | [[Client]] | clientID | 1 |
| [[Email]] | [[Contactgegevens]] | contactgegevensID | 1 |
| [[GeindiceerdZorgzwaartepakket]] | [[WlzIndicatie]] | wlzIndicatieID | 1 |
| [[Grondslag]] | [[WlzIndicatie]] | wlzIndicatieID | 1 |
| [[Stoornis]] | [[WlzIndicatie]] | wlzIndicatieID | 1 |
| [[StoornisScore]] | [[WlzIndicatie]] | wlzIndicatieID | 1 |
| [[Telefoon]] | [[Contactgegevens]] | contactgegevensID | 1 |
| [[VervallenGeldigheid]] | [[WlzIndicatie]] | wlzIndicatieID | 1 |
| [[WlzIndicatie]] | [[Client]] | clientID | 1 |
| [[Wzd]] | [[WlzIndicatie]] | wlzIndicatieID | 1 |

## Bron

- Klassen-data komt uit `iwlz-specs/indicatieregister-3/klassen/`.
- ERD-afbeelding: `(ontbreekt)` (canonieke bron in iwlz-specs/indicatieregister-3/erd/).
- Opgehaald: 2026-10-23
