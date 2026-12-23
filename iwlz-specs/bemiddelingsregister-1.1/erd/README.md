---
type: erd
model: bemiddelingsregister-1.1
titel: Entiteit-relatiediagram bemiddelingsregister-1.1
aantal-klassen: 8
aantal-relaties: 9
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - erd
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# bemiddelingsregister-1.1 — ERD

## Mermaid (afgeleid uit klasse-attributen)

```mermaid
erDiagram
  Client ||--o{ Bemiddeling : "clientID"
  Bemiddeling ||--o{ Bemiddelingspecificatie : "bemiddelingID"
  Client |o--o{ Contactgegevens : "clientID"
  Contactpersoon |o--o{ Contactgegevens : "contactpersoonID"
  Client ||--o{ Contactpersoon : "clientID"
  Bemiddeling ||--o{ Overdracht : "bemiddelingID"
  Bemiddelingspecificatie ||--o{ Overdrachtspecificatie : "bemiddelingspecificatieID"
  Overdracht ||--o{ Overdrachtspecificatie : "overdrachtID"
  Bemiddeling ||--o{ Regiehouder : "bemiddelingID"
```

## Klassen

| Klasse | # Attributen | Documentatie |
|--------|--------------|--------------|
| [[Bemiddeling]] | 6 | Gegevens over de verantwoordelijkheid voor het toeleiden van de cliënt naar zorg in natura, pgb of een combinatie daarvan. |
| [[Bemiddelingspecificatie]] | 16 | Toewijzing voor zorg in natura of pgb. |
| [[Client]] | 6 | Persoon met een Wlz-indicatie voor wie een bemiddeling is vastgelegd. |
| [[Contactgegevens]] | 19 | Adres, telefoonnummer(s) en e-mailadres van de cliënt of een contactpersoon. |
| [[Contactpersoon]] | 20 | Relatie van de cliënt die als contactpersoon optreedt. |
| [[Overdracht]] | 6 | Overdracht van de verantwoordelijkheid voor de cliënt aan een ander zorgkantoor als gevolg van de verhuizing van de client naar een andere zorgkantoorregio. |
| [[Overdrachtspecificatie]] | 6 | Wachtsituatie van de cliënt en einddatum van de zorgtoewijzing op moment van overdracht, per toewijzing voor zorg in natura of pgb. |
| [[Regiehouder]] | 6 | De instelling die bepaalde verantwoordelijkheid heeft richting de cliënt of patiënt, overeenkomstig de geselecteerde regierol. |

## Relaties

| Van | Naar | Via | Multipliciteit |
|-----|------|-----|----------------|
| [[Bemiddeling]] | [[Client]] | clientID | 1 |
| [[Bemiddelingspecificatie]] | [[Bemiddeling]] | bemiddelingID | 1 |
| [[Contactgegevens]] | [[Client]] | clientID | [0..1] |
| [[Contactgegevens]] | [[Contactpersoon]] | contactpersoonID | [0..1] |
| [[Contactpersoon]] | [[Client]] | clientID | 1 |
| [[Overdracht]] | [[Bemiddeling]] | bemiddelingID | 1 |
| [[Overdrachtspecificatie]] | [[Bemiddelingspecificatie]] | bemiddelingspecificatieID | 1 |
| [[Overdrachtspecificatie]] | [[Overdracht]] | overdrachtID | 1 |
| [[Regiehouder]] | [[Bemiddeling]] | bemiddelingID | 1 |

## Bron

- Klassen-data komt uit `iwlz-specs/bemiddelingsregister-1.1/klassen/`.
- ERD-afbeelding: `(ontbreekt)` (canonieke bron in iwlz-specs/bemiddelingsregister-1.1/erd/).
- Opgehaald: 2026-12-22
