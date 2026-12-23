---
code: INFORMATIEVE_NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR
type: notificatie
model: bemiddelingsregister-1.1
titel: INFORMATIEVE_NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR
notificatie-type: VERPLICHT (*zolang er geen abonnementenregistratie beschikbaar is*)
ontvanger: "elk uitvoerend zorgkantoor (`Bemiddelingspecificatie.uitvoerendZorgkantoor`) met een Bemiddelingspecificatie waarvan op het moment van registratie van de nieuwe Bemiddelingspecificatie: <br/> <ol><li>de toewijzingIngangsdatum  (of eerder vaststellingMoment) van de eigen Bemiddelingspecificatie voor of gelijk is aan de toewijzingEinddatum (of later vaststellingMoment) van de nieuwe Bemiddelingspecificatie en <br/> <li/> de toewijzingEinddatum van de eigen Bemiddelingspecificatie na of gelijk is aan de toewijzingIngangsdatum (of eerder vaststellingMoment) van de nieuwe Bemiddelingspecificatie.<li/>en de toewijzingEinddatum van de eigen Bemiddelingspecificatie kleiner of gelijk is aan  31 mei van het jaar dat volgt op de einddatum van die eigen Bemiddelingspecificatie.</ol>"
aanleiding: de registratie van een Bemiddelingspecificatie in het Bemiddelingsregister
bron-url: https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/bemiddelingsregister/bemiddelingsregister-1_1/notificaties/informatieve_nieuwe_bemiddelingspecificatie_zorgkantoor.md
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

# INFORMATIEVE_NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR

## Documentatie

Notificatie aan het uitvoerend zorgkantoor als het verantwoordelijke zorgkantoor een nieuwe Bemiddelingspecificatie  heeft geregistreerd, die niet voor dat uitvoerend zorgkantoor is of voor het verantwoordelijk zorgkantoor zelf.

Het uitvoerende (bovenregionale) zorgkantoor is daarmee informatief geïnformeerd over de registratie van een nieuwe bemiddelingsspecificatie, naast een overlappende bemiddelingspecificatie van dat zorgkantoor zelf.

De notificatie bevat informatie waarmee dat zorgkantoor de Bemiddelingspecificatie kan raadplegen.

## Aanleiding
**De trigger voor de notificatie is:** 

> de registratie van een Bemiddelingspecificatie in het Bemiddelingsregister

## Instructie
**Stel notificatie op voor:** <br/>elk uitvoerend zorgkantoor (`Bemiddelingspecificatie.uitvoerendZorgkantoor`) met een Bemiddelingspecificatie waarvan op het moment van registratie van de nieuwe Bemiddelingspecificatie: <br/> <ol><li>de toewijzingIngangsdatum  (of eerder vaststellingMoment) van de eigen Bemiddelingspecificatie voor of gelijk is aan de toewijzingEinddatum (of later vaststellingMoment) van de nieuwe Bemiddelingspecificatie en <br/> <li/> de toewijzingEinddatum van de eigen Bemiddelingspecificatie na of gelijk is aan de toewijzingIngangsdatum (of eerder vaststellingMoment) van de nieuwe Bemiddelingspecificatie.<li/>en de toewijzingEinddatum van de eigen Bemiddelingspecificatie kleiner of gelijk is aan  31 mei van het jaar dat volgt op de einddatum van die eigen Bemiddelingspecificatie.</ol> 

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
    trigger:- nieuwe Bemiddelingspecificatie
  opstellen: Stel notificatie
    opstellen: - INFORMATIEVE_NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR
    opstellen: - voor het uitvoerendZorgkantoor
    opstellen: - met een met de nieuwe bemiddelingspecificatie
    opstellen: - overlappende bemiddelingspecificatie
    opstellen: - als dit een ander is dan het verantwoordelijk zorgkantoor
    opstellen: - en niet hetzelfde als het uitvoerend zorgkantoor van de 
    opstellen: - nieuwe bemiddelingspecificatie zelf
  verstuur:Verstuur 
    verstuur: notificatie
  ontvanger:Uitvoerend zorgkantoor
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
| eventType | "INFORMATIEVE_NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR" | ```"eventType": "INFORMATIEVE_NIEUWE_BEMIDDELINGSPECIFICATIE_ZORGKANTOOR"``` |
| subjectList |  | ```"subjectList": [{```|
| ../subject | "Bemiddeling/{bemiddelingID}" | "subject": "Bemiddeling/ef88ce35-58fa-4e6d-ac7a-6e298dd211d6"|
| ../recordID | "Bemiddelingspecificatie/{bemiddelingspecificatieID}" | "recordID": "Bemiddelingspecificatie/ef88ce35-58fa-4e6d-ac7a-6e298dd211d6" |
| | | ```}]``` |

## Bron

- Canoniek: [docs/bemiddelingsregister/bemiddelingsregister-1_1/notificaties/informatieve_nieuwe_bemiddelingspecificatie_zorgkantoor.md](https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/bemiddelingsregister/bemiddelingsregister-1_1/notificaties/informatieve_nieuwe_bemiddelingspecificatie_zorgkantoor.md)
- Opgehaald: 2026-12-22
