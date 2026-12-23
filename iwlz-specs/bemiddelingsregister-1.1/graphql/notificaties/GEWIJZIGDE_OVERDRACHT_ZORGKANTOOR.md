---
code: GEWIJZIGDE_OVERDRACHT_ZORGKANTOOR
type: notificatie
model: bemiddelingsregister-1.1
titel: GEWIJZIGDE_OVERDRACHT_ZORGKANTOOR
notificatie-type: VERPLICHT
ontvanger: het zorgkantoor dat geregistreerd is onder verantwoordelijke zorgkantoor in de gewijzigde overdracht.
aanleiding: een wijziging van een Overdracht in het Bemiddelingsregister
bron-url: https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/bemiddelingsregister/bemiddelingsregister-1_1/notificaties/gewijzigde_overdracht_zorgkantoor.md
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

# GEWIJZIGDE_OVERDRACHT_ZORGKANTOOR

## Documentatie

Notificatie aan het verantwoordelijk zorgkantoor dat als verantwoordelijk zorgkantoor is geregistreerd in de overdracht waarvan de inhoud is gewijzigd. 

Het nieuw verantwoordelijk zorgkantoor is daarmee op de hoogte gesteld van wijziging in een dossieroverdracht van een client. De notificatie bevat informatie waarmee dat zorgkantoor de Overdracht kan raadplegen.

## Aanleiding
**De trigger voor de notificatie is:** 

> een wijziging van een Overdracht in het Bemiddelingsregister

## Instructie
**Stel notificatie op voor:** 
> het zorgkantoor dat geregistreerd is onder verantwoordelijke zorgkantoor in de gewijzigde overdracht.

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
  verzender:Huidig verantwoordelijk zorgkantoor
  trigger:Trigger
trigger:- Wijziging van de inhoud 
trigger:- van een overdracht
  opstellen:Stel notificatie
opstellen:- GEWIJZIGDE_OVERDRACHT_ZORGKANTOOR
opstellen:- voor het verantwoordelijkeZorgkantoor in
opstellen:de gewijzigde overdracht
  verstuur:Verstuur 
  verstuur: notificatie
  ontvanger:Nieuw verantwoordelijk zorgkantoor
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
| ontvangerIDType | "UZOVI" | ```"ontvangerIDType": "UZOVI"``` |
| ontvangerID | {uzovi-code ontvanger} | ```"ontvangerID": "5151"``` |
| ontvangerKenmerk | NULL | |
| eventType | "GEWIJZIGDE_OVERDRACHT_ZORGKANTOOR" | ```"eventType": "GEWIJZIGDE_OVERDRACHT_ZORGKANTOOR"``` |
| subjectList |  | ```"subjectList": [{```|
| ../subject | "Overdracht/{overdrachtID}" | "subject": "Overdracht/ef88ce35-58fa-4e6d-ac7a-6e298dd211d6"|
| ../recordID | "Overdracht/{overdrachtID}" | "recordID": "Overdracht/ef88ce35-58fa-4e6d-ac7a-6e298dd211d6" |
| | | ```}]``` |

## Bron

- Canoniek: [docs/bemiddelingsregister/bemiddelingsregister-1_1/notificaties/gewijzigde_overdracht_zorgkantoor.md](https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/bemiddelingsregister/bemiddelingsregister-1_1/notificaties/gewijzigde_overdracht_zorgkantoor.md)
- Opgehaald: 2026-12-22
