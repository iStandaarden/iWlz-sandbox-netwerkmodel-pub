---
type: erd
model: indicatieregister-2
titel: Entiteit-relatiediagram Indicatieregister 2
aantal-klassen: 14
aantal-relaties: 14
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - indicatieregister-2
  - erd
productset-status: actief
---

# Indicatieregister 2 — ERD

## Visuele weergave (iStandaarden)

![ERD Indicatieregister 2](Indicatieregister-ERD.gif)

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
| [[WlzIndicatie]] | 12 | De indicatie bevat de indicatiebesluitgegevens van de cliënt. |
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
| [[WlzIndicatie]] | [[Client]] | clientID | 1 |
| [[Wzd]] | [[WlzIndicatie]] | wlzIndicatieID | 1 |

## Bron

- Klassen-data komt uit `iwlz-specs/indicatieregister-2/klassen/`.
- ERD-afbeelding: `Indicatieregister-ERD.gif` (canonieke bron in iwlz-specs/indicatieregister-2/erd/).
- Opgehaald: 2026-10-23
