---
code: UCBR-0008
type: toegangscontrole
model: bemiddelingsregister-1.1
actor: Zorgkantoor
gepaard-met: "[[UCBR-0008]]"
bron-url: https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/bemiddelingsregister/bemiddelingsregister-1_1/toegangscontrole/UCBR-0008-toegangscontrole.md
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - toegangscontrole
  - zorgkantoor
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Toegangscontrole: Raadplegen van de Overdracht door het nieuwe verantwoordelijke zorgkantoor inclusief contactgegevens en regiehouder (UCBR-0008)   

Beschrijving van de **toegangscontrole** door de Policy Decision Point (PDP) en indien van toepassing Policy Information Point (PIP).

N.b. Het valideren van de Acces-token door de PEP is geen onderdeel van de ze beschrijving.

## Toegangscontrole PDP
### Subject
- **Entiteit:** Zorgkantoor (nieuw verantwoordelijk)
- **Kenmerk:** In bezit van een access-token met daarin de eigen `uzovicode`


### **Action**
- **Type:** `raadplegen` (read)
- **Omschrijving:** Uitvoeren van GraphQL-query [[QBR-0008-ZKn|QBR-0008-ZKn.graphqlgraphql]] op het bemiddelingsregister door een zorgkantoor.


### **Resource**
- **Type:** `Bemiddelingsregister`
- **ID:** `overdrachtID`
- **Beperking:** Alleen toegang tot gegevens waarvoor het zorgkantoor een Overdracht heeft (op basis van uzovicode, overdrachtID, overdrachtDatum)
- **Inhoud:** Alleen de nodes Overdracht en de gerelateerde Bemiddeling en Overdrachtspecificatie en Bemiddelingspecificatie en de Client Contactgegevens, Contactpersonen en Regiehouder die in periode overlap hebben met de Overdracht (op basis van overdrachtdatum minus 1 dag), mogen direct worden opgevraagd.



### **Context**
- **Query-parameters vereist:** De `overdrachtID`, de `overdrachtDatum`, de `overdrachtDatumMinus1Dag` en de `uzovicode` moeten aanwezig zijn in de query
- **Toegangsvoorwaarde:**  Er is alleen toegang als aan alle volgende voorwaarden is voldaan:
  - De parameter `overdrachtID` is aanwezig in de query;
  - De parameter `overdrachtDatum` is aanwezig in de query;
  - De parameter `overdrachtDatumMinus1Dag` is aanwezig in de query;
  - De parameter `uzovicode` is aanwezig in de query;
  - De **access-token** bevat een geldige `uzovicode` van het zorgkantoor;
  - De in de query meegegeven `uzovicode` komt overeen met de `uzovicode` in de access-token;


### Resultaat

> Toegang tot het Bemiddelingsregister via query [[QBR-0008-ZKn|QBR-0008-ZKn.graphqlgraphql]]) is **alleen toegestaan** als:
>
> - Parameter **`overdrachtID`** is meegegeven in de query;
> - Parameter **`overdrachtDatum`** is aanwezig in de query;
> - Parameter **`overdrachtDatumMinus1Dag`** is aanwezig in de query;
> - Parameter **`uzovicode`** is meegegeven in de query;
> - De access-token bevat een geldige **`uzovicode`**;
> - De in de query meegegeven `uzovicode` komt overeen met de `uzovicode` in de access-token; 
> 
> Als aan alle voorwaarden is voldaan, mogen de nodes `Overdrachtspecificatie`, `Bemiddeling`, `Bemiddelingspecificatie` en `Client` die horen bij deze `Overdracht` en de  `Contactgegevens`, `Contactpersonen` en `Regiehouder` die in periode overlap hebben met de `Overdracht` (op basis van `overdrachtDatumMinus1Dag`), mogen direct worden opgevraagd.


## Toegangscontrole-flows Zorgkantoor: QBR-0008-ZKn.graphql

Beschrijving van het autorisatieproces door de PEP.

### **schematisch:**

```mermaid
---
config:
  theme: neutral
  look: classic
---
stateDiagram
  direction TB
  [*] -->  indienen
  indienen --> validerenT
  state PEP {
    direction TB

    validerenT --> validerenR: access-token is geldig
    state PDP {
    validerenR --> checkInput01
    state check01 <<choice>>
    checkInput01 --> check01

    check01 --> checkInput02:ja
    check01 --> error:nee
        state check02 <<choice>>
        checkInput02 --> check02
        check02 --> error:nee
        check02 --> access:ja
    error
    access
    }

  }

  error --> [*]
  access --> resource
  resource --> [*]
  
  PEP:Autorisatie controle PEP
  PDP:Toegangscontrole PDP
  indienen: Ontvang QBR-0008-ZKn + Access token
  validerenT: Valideer access token
  validerenR: Valideer Request
  checkInput01:Check input aanwezig?
  checkInput01:- overdrachtID
  checkInput01:- overdrachtDatum
  checkInput01:- overdrachtDatumMinus1Dag
  checkInput01:- verantwoordelijkZorgkantoor
  checkInput02:Check
  checkInput02:input verantwoordelijkZorgkantoor matcht 
  checkInput02:met waarde in Access token
  error:geen toegang tot Resource

  access:toegang tot Resource
  resource: Query mag door naar Bemiddelingsregister
  style validerenR,checkInput01,checkInput02 fill:#FFD600
  style valideer2 fill:#C8E6C9
  style error fill:#D50000
  style access,Query,resource fill:#00C853
  style indienen fill:#BBDEFB,color:none

```


| # | Toelichting |
| --: | :-- |
| 1. |Ontvangst GraphQL-request + access-token door **PEP** |
| 2. |De **PEP** valideert de access-token en geeft na goedkeur het request door aan de PDP |
| 3. |De **PDP** controleert op:<br/>1. Of het request voldoet aan de template en er geen ongeoorloofde gegevens worden opgevraagd.<br/>2. Aanwezigheid van de verplichte parameters in het request;<br/>3. Of de **`uzovicode`** in request overeenkomt met de waarde in de **`access-token`**;<br/><br/>Is aan alle voorwaarden voldaan?<br/> - **Ja** →  Ga verder naar stap 4<br/>- **Nee** → *Einde proces (geen toegang.)*   |
| 4. | Het zorgkantoor krijgt toegang tot het bemiddelingsregister.|
| 5. | *Einde* |


## Toegangscontrole PIP:
```gql
nvt

```

## Bron

- Canoniek: [docs/bemiddelingsregister/bemiddelingsregister-1_1/toegangscontrole/UCBR-0008-toegangscontrole.md](https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/bemiddelingsregister/bemiddelingsregister-1_1/toegangscontrole/UCBR-0008-toegangscontrole.md)
- Opgehaald: 2026-12-22
