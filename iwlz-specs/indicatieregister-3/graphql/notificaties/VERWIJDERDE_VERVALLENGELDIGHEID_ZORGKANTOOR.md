---
code: VERWIJDERDE_VERVALLENGELDIGHEID_ZORGKANTOOR
type: notificatie
model: indicatieregister-3
titel: VERWIJDERDE_VERVALLENGELDIGHEID_ZORGKANTOOR
notificatie-type: VERPLICHT
ontvanger: "- het zorgkantoor dat verantwoordelijk is voor de Wlz-indicatie"
aanleiding: het verwijderen van VervallenGeldigheid bij een Wlz-indicatie.
bron-url: https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/indicatieregister/indicatieregister-3/notificaties/verwijderde_vervallengeldigheid_zorgkantoor.md
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - indicatieregister-3
  - notificatie
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# VERWIJDERDE_VERVALLENGELDIGHEID_ZORGKANTOOR

## Documentatie

Notificatie aan het zorgkantoor als het CIZ een VervallenGeldigheid heeft verwijderd bij een Wlz-indicatie waarvoor dit zorgkantoor verantwoordelijk is, was of wordt.

Het zorgkantoor is daarmee op de hoogte gesteld dat een VervallenGeldigheid is verwijderd. De notificatie bevat informatie waarmee dat zorgkantoor de Wlz-indicatie kan raadplegen.

## Aanleiding
**De trigger voor de notificatie is:** 

  > het verwijderen van VervallenGeldigheid bij een Wlz-indicatie. 

## Instructie
**Stel notificatie op voor:** 

> - het zorgkantoor dat verantwoordelijk is voor de Wlz-indicatie
> - het zorgkantoor dat verantwoordelijk is geweest voor de Wlz-indicatie
> - het zorgkantoor dat door overdracht verantwoordelijk wordt voor de Wlz-indicatie
> - het zorgkantoor dat uitvoerend is voor de Wlz-indicatie
> - het zorgkantoor dat uitvoerend is geweest voor de Wlz-indicatie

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
  verzender:CIZ
  trigger:Trigger
trigger:- Verwijderen van
trigger:- VervallenGeldigheid
  opstellen:Stel notificatie op voor
opstellen:- alle verantwoordelijke (huidig, verleden, toekomstig) zorgkantoren
opstellen:- VERWIJDERDE_VERVALLENGELDIGHEID_ZORGKANTOOR
  verstuur:Verstuur 
  verstuur: notificatie
  ontvanger:Verantwoordelijk zorgkantoor
  ontvang:Ontvang 
  ontvang:notificatie
  verwerk:Verwerk 
  verwerk:notificatie

```

## Inhoud van de notificatie

| Variabele | Waarde | Voorbeeld | 
| :-- | :-- | :-- |
| timestamp | {timestamp} | ```"timestamp": "2024-07-02T00:00:00.000Z"``` | 
| afzenderIDType | "KVK" | ```"afzenderIDType": "KVK"``` |
| afzenderID | "62253778" | ```"afzenderID": "62253778"``` |
| ontvangerIDType | "UZOVI" | ```"ontvangerIDType": "UZOVI"``` |
| ontvangerID | {uzovi-code ontvanger} | ```"ontvangerID": "5151"``` |
| ontvangerKenmerk | NULL | |
| eventType | "VERWIJDERDE_VERVALLENGELDIGHEID_ZORGKANTOOR" | ```"eventType": "VERWIJDERDE_VERVALLENGELDIGHEID_ZORGKANTOOR"``` |
| subjectList |  | ```"subjectList": [{```|
| ../subject | "WlzIndicatie/{wlzIndicatieID}" | ```"subject": "WlzIndicatie/ef88ce35-58fa-4e6d-ac7a-6e298dd211d6"``` |
| ../recordID | "WlzIndicatie/{wlzIndicatieID}" | ```"recordID": "WlzIndicatie/ef88ce35-58fa-4e6d-ac7a-6e298dd211d6"``` |
| | | ```}]``` |

## Bron

- Canoniek: [docs/indicatieregister/indicatieregister-3/notificaties/verwijderde_vervallengeldigheid_zorgkantoor.md](https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/indicatieregister/indicatieregister-3/notificaties/verwijderde_vervallengeldigheid_zorgkantoor.md)
- Opgehaald: 2026-12-22
