---
type: klasse
model: bemiddelingsregister-1.1
naam: Overdracht
aantal-attributen: 6
sleutel-attributen:
  - overdrachtID
  - bemiddelingID
  - verantwoordelijkZorgkantoor
bron-url: https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/overdracht/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - klasse
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Overdracht

Overdracht van de verantwoordelijkheid voor de cliënt aan een ander zorgkantoor als gevolg van de verhuizing van de client naar een andere zorgkantoorregio.

## Attributen

| Attribuut | Datatype | Multipliciteit | Sleutel | Documentatie |
|-----------|----------|----------------|---------|--------------|
| [[Overdracht.overdrachtID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Overdracht. |
| [[Overdracht.bemiddelingID]] | [[LDT_UUID]] | 1 | ja | Technische sleutel van de entiteit Bemiddeling. |
| [[Overdracht.verantwoordelijkZorgkantoor]] | [[LDT_ZorgkantoorCode]] | 1 | ja | Aanduiding van het nieuwe zorgkantoor dat vanaf de overdracht verantwoordelijk is voor het uitvoeren van de Wlz voor de cliënt. |
| [[Overdracht.vaststellingMoment]] | [[LDT_DatumTijd]] | 1 |  | Datum en tijdstip waarop het zorgkantoor de dossieroverdracht heeft vastgesteld. |
| [[Overdracht.overdrachtdatum]] | [[LDT_Datum]] | 1 |  | Datum waarop het dossier van de cliënt wordt overgedragen aan het nieuwe zorgkantoor. Dit is de eerste dag waarop het nieuwe zorgkantoor verantwoordelijk is voor de client. |
| [[Overdracht.verhuisdatum]] | [[LDT_Datum]] | 1 |  | Ingangsdatum van het nieuwe adres van de cliënt zoals vastgelegd in de Basis Registratie Personen (BRP). |

## Regels op klasse / attributen / datatypen

| Element | Regel | Titel |
|---------|-------|-------|
| Overdracht | [[GGR0016]] | GGR0016: Binnen een register moet de logische sleutel uniek zijn. |
| [[Overdracht.overdrachtdatum]] | [[BRG0042]] | BRG0042: Overdrachtdatum vullen met een datum die groter is dan vaststellingMoment van de Overdracht. |
| [[Overdracht.overdrachtdatum]] | [[BRG0043]] | BRG0043: Als Bemiddeling een Bemiddelingspecificatie bevat waarvan de leveringsvorm gevuld is met 2 (Persoonsgebonden budget (PGB)), dan overdrachtdatum vullen met 1 januari. |
| [[Overdracht.vaststellingMoment]] | [[BRG0026]] | BRG0026: VaststellingMoment vullen met een datum en tijdstip die niet in de toekomst liggen. |
| [[Overdracht.vaststellingMoment]] | [[BRI0005]] | BRI0005: Hoe moet worden omgegaan met vaststellingMoment in het Bemiddelingsregister? |
| [[Overdracht.verantwoordelijkZorgkantoor]] | [[GGR0014]] | GGR0014: Vullen met een waarde uit de gekoppelde codelijst. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_UUID]] | [[RS024]] | RS024: Maximale lengte 36 posities |
| [[LDT_UUID]] | [[RS038]] | RS038: Vullen met UUID versie 4. |
| [[LDT_DatumTijd]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |
| [[LDT_ZorgkantoorCode]] | [[RS011]] | RS011: Maximale lengte 4 posities |
| [[LDT_Datum]] | [[RS050]] | RS050: Datum vullen volgens UTC-tijdsaanduiding met ISO 8601:2019-notatie. |

## Bron

- Canoniek: <https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1.1/registers/bemiddelingsregister_klassen/overdracht/>
- Opgehaald: 2026-12-22
