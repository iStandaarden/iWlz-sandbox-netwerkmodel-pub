---
code: VERWIJDERDE_REGIEHOUDER_ZORGKANTOOR
type: notificatie
model: bemiddelingsregister-1.1
titel: VERWIJDERDE_REGIEHOUDER_ZORGKANTOOR
notificatie-type: VERPLICHT (*zolang er geen abonnementenregistratie beschikbaar is*)
ontvanger: voor elk uitvoerende zorgkantoor (`Bemiddelingspecificatie.uitvoerendZorgkantoor`) met een Bemiddelingspecificatie waarvan de ingangsdatum (`Bemiddelingspecificatie.toewijzingIngangsdatum`) (of eerder vaststellingsmoment (`Bemiddelingspecificatie.vaststellingMoment`)) voor of gelijk aan en de einddatum (`Bemiddelingspecificatie.toewijzingEinddatum`) na het moment van verwijderen van de regiehouder ligt.
aanleiding: de verwijdering van een Regiehouder in het Bemiddelingsregister
bron-url: https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/bemiddelingsregister/bemiddelingsregister-1_1/notificaties/verwijderde_regiehouder_zorgkantoor.md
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

# VERWIJDERDE_REGIEHOUDER_ZORGKANTOOR

## Documentatie

Notificatie aan het uitvoerend zorgkantoor dat op het moment dat het verantwoordelijke zorgkantoor een `Regiehouder` heeft verwijderd een actuele `Bemiddelingsspecificatie` heeft.

Het uitvoerend zorgkantoor is dan geïnformeerd over de wijziging van een regierol aan een zorgaanbieder door het verantwoordelijke zorgkantoor. De notificatie bevat informatie waarmee het zorgkantoor de Regiehouder (en regierol) kan raadplegen.


## Aanleiding
**De trigger voor de notificatie is:** 

> de verwijdering van een Regiehouder in het Bemiddelingsregister

## Instructie
**Stel notificatie op voor:** 
> voor elk uitvoerende zorgkantoor (`Bemiddelingspecificatie.uitvoerendZorgkantoor`) met een Bemiddelingspecificatie waarvan de ingangsdatum (`Bemiddelingspecificatie.toewijzingIngangsdatum`) (of eerder vaststellingsmoment (`Bemiddelingspecificatie.vaststellingMoment`)) voor of gelijk aan en de einddatum (`Bemiddelingspecificatie.toewijzingEinddatum`) na het moment van verwijderen van de regiehouder ligt.

## Type
Het type-notificatie: 
> VERPLICHT (*zolang er geen abonnementenregistratie beschikbaar is*)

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
  trigger:- Registratie van
  trigger:- nieuwe Regiehouder
  opstellen:Stel notificatie
  opstellen:- VERWIJDERDE_REGIEHOUDER_ZORGKANTOOR
  opstellen:- voor het uitvoerendzorgkantoor
  opstellen:- in de Bemiddelingspecificatie
  opstellen:- die op moment van verwijdering van een Regiehouder
  opstellen:- overlap heeft met dat moment
  verstuur: Verstuur 
  verstuur: notificatie
  ontvanger: Zorgkantoor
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
| ontvangerIDType | "UZOVI" | ```"afzenderIDType": "UZOVI"``` |
| ontvangerID | {uzovi-code ontvanger} | ```"afzenderID": "5151"``` |
| ontvangerKenmerk | NULL | |
| eventType | "VERWIJDERDE_REGIEHOUDER_ZORGKANTOOR" | ```"eventType": "VERWIJDERDE_REGIEHOUDER_ZORGKANTOOR"``` |
| subjectList |  | ```"subjectList": [{```|
| ../subject | "Bemiddelingspecificatie/{bemiddelingspecificatieID}" | "subject": "Bemiddelingspecificatie/4ab74681-aaed-4bd0-aa90-89ba8fbeb1b4"|
| ../recordID | "Regiehouder/{regiehouderID}" | "recordID": "Regiehouder/64b0c1ba-221b-4db7-b69e-79bc31ef95c4" |
| | | ```}]``` |

## Bron

- Canoniek: [docs/bemiddelingsregister/bemiddelingsregister-1_1/notificaties/verwijderde_regiehouder_zorgkantoor.md](https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/bemiddelingsregister/bemiddelingsregister-1_1/notificaties/verwijderde_regiehouder_zorgkantoor.md)
- Opgehaald: 2026-12-22
