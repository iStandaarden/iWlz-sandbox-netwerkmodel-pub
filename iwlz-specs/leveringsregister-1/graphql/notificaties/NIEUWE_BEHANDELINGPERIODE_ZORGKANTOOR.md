---
code: NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR
type: notificatie
model: leveringsregister-1
titel: NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR
notificatie-type: VERPLICHT
ontvanger: null
aanleiding: null
bron-url: https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/leveringsregister/leveringsregister-1/notificaties/nieuwe_behandelingperiode_zorgkantoor.md
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - notificatie
productset-status: actief
---

# NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR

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
  verzender: Aanbieder (bronhouder)
  trigger:Trigger
  trigger:- Registratie van
  trigger:- nieuwe Behandelingperiode
  opstellen:Stel notificatie
  opstellen:NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR
  opstellen:- voor het zorgkantoor
  opstellen:- dat verantwoordelijk of uitvoerend is
  verstuur:Verstuur 
  verstuur: notificatie
  ontvanger: Zorgkantoor
  ontvang:Ontvang 
  ontvang:notificatie
  verwerk:Verwerk 
  verwerk:notificatie

```

**Inhoud**

- [NIEUWE\_BEHANDELINGPERIODE\_ZORGKANTOOR](#nieuwe_behandelingperiode_zorgkantoor)
  - [Documentatie](#documentatie)
  - [Trigger](#trigger)
  - [Instructie](#instructie)
  - [Type](#type)
  - [Inhoud notificatie](#inhoud-notificatie)



## Documentatie
Notificatie aan het zorgkantoor wanneer de aanbieder een nieuwe behandelingperiode registreert.

Het zorgkantoor is daarmee geïnformeerd over de registratie van een nieuwe behandelingperiode. 

De notificatie bevat informatie waarmee het zorgkantoor de behandelingperiode kan raadplegen.

## Trigger
De trigger voor het opstellen van de notificatie is: 
 > De registratie van een `Behandelingperiode` in het Leveringsregister

## Instructie
Stel de notificatie op voor: 
> 1. het zorgkantoor dat **verantwoordelijk** is voor de bemiddelingspecificatie waarnaar is verwezen met `bemiddelingspecificatieID` in de `Levering` waaronder de `Behandelingperiode` is geregistreerd.
> 2. het zorgkantoor dat **uitvoerend** is voor de bemiddelingspecificatie waarnaar is verwezen met `bemiddelingspecificatieID` in de `Levering` waaronder de `Behandelingperiode` is geregistreerd, indien deze afwijkend is van het verantwoordelijk zorgkantoor.

## Type
Het type notificatie is:
> VERPLICHT

## Inhoud notificatie
| **Variabele** 	| **Waarde** 	| **Voorbeeld** 	|
|---	|---	|---	|
| timestamp 	| {timestamp} 	| `timestamp: "2024-07-02T00:00:00.000Z"` 	|
| afzenderIDType 	| AGBCODE 	| `afzenderIDType: "AGBCODE"`	|
| afzenderID 	| {agb-code afzender} 	| `afzenderID: "12345678"` 	|
| ontvangerIDType 	| UZOVI 	| `ontvangerIDType: "UZOVI"` 	|
| ontvangerID 	| {uzovi-code ontvanger} 	| `ontvangerID: "5555"` 	|
| ontvangerKenmerk 	| NULL 	|  	|
| eventType 	| NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR 	| `eventType: "NIEUWE_BEHANDELINGPERIODE_ZORGKANTOOR"` 	|
| subjectList 	|  	| `subjectList: [{` 	|
| ../subject 	| Levering/{bemiddelingspecificatieID}	| `subject: "Levering/ef88ce35-58fa-4e6d-ac7a-6e298dd211d6"` 	|
| ../recordID 	| Behandelingperiode/{behandelingperiodeID} 	| `subject: "Behandelingperiode/76f17bb6-31b3-4042-9417-6e6bb101ce30"` 	|
| | | `}]` |

## Bron

- Canoniek: [docs/leveringsregister/leveringsregister-1/notificaties/nieuwe_behandelingperiode_zorgkantoor.md](https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/leveringsregister/leveringsregister-1/notificaties/nieuwe_behandelingperiode_zorgkantoor.md)
- Opgehaald: 2026-12-22
