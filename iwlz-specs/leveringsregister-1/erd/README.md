---
type: erd
model: leveringsregister-1
titel: Entiteit-relatiediagram Leveringsregister 1
aantal-klassen: 8
aantal-relaties: 7
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - erd
productset-status: actief
---

# Leveringsregister 1 — ERD

## Visuele weergave (iStandaarden)

![ERD Leveringsregister 1](ERD-Leveringsregister.gif)

## Mermaid (afgeleid uit klasse-attributen)

```mermaid
erDiagram
  Levering ||--o{ Afstel : "leveringID"
  Leveringperiode ||--o{ Behandelingperiode : "leveringperiodeID"
  Client ||--o{ Levering : "clientID"
  Levering ||--o{ Leveringperiode : "leveringID"
  Levering ||--o{ Uitstelperiode : "leveringID"
  Levering ||--o{ Verzoek : "leveringID"
  Verzoek ||--o{ VerzoekAanbieder : "verzoekID"
```

## Klassen

| Klasse | # Attributen | Documentatie |
|--------|--------------|--------------|
| [[Afstel]] | 6 | Gegevens over het definitief niet doorgaan van de levering van de toegewezen zorg of ondersteuning. |
| [[Behandelingperiode]] | 4 | Periode waarin behandeling wordt geleverd door de aanbieder waarbij de cliënt is opgenomen. |
| [[Client]] | 2 | Persoon met een toewijzing voor zorg of ondersteuning vanuit de Wlz, Wmo of Jw voor wie een levering is vastgelegd. |
| [[Levering]] | 3 | Gegevens over de levering van zorg of ondersteuning en over verzoeken voor toewijzingen voor het leveren van zorg of ondersteuning. |
| [[Leveringperiode]] | 8 | Periode waarin de toegewezen zorg of ondersteuning geleverd wordt aan de cliënt. |
| [[Uitstelperiode]] | 8 | Periode waarin levering van de toegewezen zorg of ondersteuning is uitgesteld en de cliënt op levering wacht. |
| [[Verzoek]] | 12 | Gegevens over een verzoek (aanvraag) voor een of meer nieuwe of aangepaste toewijzingen. |
| [[VerzoekAanbieder]] | 8 | Gegevens over de aangevraagde toewijzing gespecificeerd per aanbieder. |

## Relaties

| Van | Naar | Via | Multipliciteit |
|-----|------|-----|----------------|
| [[Afstel]] | [[Levering]] | leveringID | 1 |
| [[Behandelingperiode]] | [[Leveringperiode]] | leveringperiodeID | 1 |
| [[Levering]] | [[Client]] | clientID | 1 |
| [[Leveringperiode]] | [[Levering]] | leveringID | 1 |
| [[Uitstelperiode]] | [[Levering]] | leveringID | 1 |
| [[Verzoek]] | [[Levering]] | leveringID | 1 |
| [[VerzoekAanbieder]] | [[Verzoek]] | verzoekID | 1 |

## Bron

- Klassen-data komt uit `iwlz-specs/leveringsregister-1/klassen/`.
- ERD-afbeelding: `ERD-Leveringsregister.gif` (canonieke bron in iwlz-specs/leveringsregister-1/erd/).
- Opgehaald: 2026-12-22
