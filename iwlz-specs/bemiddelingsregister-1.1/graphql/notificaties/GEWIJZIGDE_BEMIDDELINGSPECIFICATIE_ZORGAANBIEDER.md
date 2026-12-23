---
code: GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER
type: notificatie
model: bemiddelingsregister-1.1
titel: GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER
notificatie-type: VERPLICHT
ontvanger: de zorgaanbieder die geregistreerd is onder instelling in de Bemiddelingspecificatie.
aanleiding: de wijziging van een Bemiddelingspecificatie in het Bemiddelingsregister
bron-url: https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/bemiddelingsregister/bemiddelingsregister-1_1/notificaties/gewijzigde_bemiddelingspecificatie_zorgaanbieder.md
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - notificatie
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER

## Documentatie

Notificatie aan de zorgaanbieder als het verantwoordelijke zorgkantoor een Bemiddelingspecificatie van deze zorgaanbieder heeft gewijzigd. 

De zorgaanbieder is daarmee geïnformeerd over een wijziging van een bemiddelingsspecificatie voor het leveren van zorg aan een client. De notificatie bevat informatie waarmee de zorgaanbieder de Bemiddelingspecificatie kan raadplegen.

## Aanleiding
**De trigger voor de notificatie is:** 

> de wijziging van een Bemiddelingspecificatie in het Bemiddelingsregister

## Instructie
**Stel notificatie op voor:** 
> de zorgaanbieder die geregistreerd is onder instelling in de Bemiddelingspecificatie.

## Type
Het type-notificatie: 
> VERPLICHT

## Schematisch

```mermaid
---
config:
  theme: neutral
  look: classic
---
stateDiagram
  direction LR
  state verzender {
    direction TB
    trigger --> opstellen
    opstellen --> verstuur
    trigger
    opstellen
    verstuur
  }
  state ontvanger {
    direction TB
    ontvang --> verwerk
    ontvang
    verwerk
  }
  [*] --> trigger
  verstuur --> ontvang
  verwerk --> [*]
  verzender:Verantwoordelijk zorgkantoor
  trigger:Trigger
trigger:- Wijziging van
trigger:- Bemiddelingspecificatie
  opstellen:Stel notificatie
opstellen:- GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER
opstellen:- voor de zorgaanbieder
opstellen:- in de bemiddelingspecificatie
  verstuur:Verstuur 
  verstuur: notificatie
  ontvanger: Zorgaanbieder
  ontvang:Ontvang 
  ontvang:notificatie
  verwerk:Verwerk 
  verwerk:notificatie

```


## Inhoud van de notificatie

| Variabele | Waarde | Voorbeeld | 
| :-- | :-- | :-- |
| timestamp | {timestamp} | ```"timestamp": "2024-07-02T00:00:00.000Z"``` | 
| afzenderIDType | "UZOVI" | ```"afzenderIDType": "UZOVI"``` |
| afzenderID | {uzovi-code afzender} | ```"afzenderID": "5050"``` |
| ontvangerIDType | "AGBCODE" | ```"ontvangerIDType": "AGBCODE"``` |
| ontvangerID | {agb-code ontvanger} | ```"ontvangerID": "12345678"``` |
| ontvangerKenmerk | NULL | |
| eventType | "GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER" | ```"eventType": "GEWIJZIGDE_BEMIDDELINGSPECIFICATIE_ZORGAANBIEDER"``` |
| subjectList |  | ```"subjectList": [{```|
| ../subject | "Bemiddeling/{bemiddelingID}" | "subject": "Bemiddeling/ef88ce35-58fa-4e6d-ac7a-6e298dd211d6"|
| ../recordID | "Bemiddelingspecificatie/{bemiddelingspecificatieID}" | "recordID": "Bemiddelingspecificatie/ef88ce35-58fa-4e6d-ac7a-6e298dd211d6" |
| | | ```}]``` |

## Bron

- Canoniek: [docs/bemiddelingsregister/bemiddelingsregister-1_1/notificaties/gewijzigde_bemiddelingspecificatie_zorgaanbieder.md](https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/bemiddelingsregister/bemiddelingsregister-1_1/notificaties/gewijzigde_bemiddelingspecificatie_zorgaanbieder.md)
- Opgehaald: 2026-12-22
