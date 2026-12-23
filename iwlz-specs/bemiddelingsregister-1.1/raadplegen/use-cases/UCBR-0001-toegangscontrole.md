---
code: UCBR-0001
type: toegangscontrole
model: bemiddelingsregister-1.1
actor: Zorgaanbieder
gepaard-met: "[[UCBR-0001]]"
bron-url: https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/bemiddelingsregister/bemiddelingsregister-1_1/toegangscontrole/UCBR-0001-toegangscontrole.md
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - toegangscontrole
  - zorgaanbieder
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Toegangscontrole: Raadplegen van de eigen bemiddelingspecificatie door (uitvoerende) Zorgaanbieder (UCBR-0001) 

Beschrijving van de **toegangscontrole** door de Policy Decision Point (PDP) en indien van toepassing Policy Information Point (PIP).

N.b. Het valideren van de Acces-token door de PEP is geen onderdeel van de ze beschrijving.

## Toegangscontrole PDP
### Subject
- **Entiteit:** Zorgaanbieder (toegewezen)
- **Kenmerk:** In bezit van een access-token met daarin de eigen `agbcode`


### **Action**
- **Type:** `raadplegen` (read)
- **Omschrijving:** Uitvoeren van GraphQL-query [[QBR-0001-ZA|QBR-0001-ZA.graphqlgraphql]] op het bemiddelingsregister door een zorgaanbieder


### **Resource**
- **Type:** `Bemiddelingsregister`
- **ID:** `bemiddelingspecificatieID`
- **Beperking:** Alleen toegang tot gegevens waarvoor de zorgaanbieder een toewijzing heeft (op basis van agbcode en bemiddelingspecificatieID)
- **Inhoud:** Alleen de nodes Bemiddelingspecificatie en de gerelateerde Bemiddeling en Client die horen bij de opgevraagde Bemiddelingspecificatie, mogen direct worden opgevraagd.


### **Context**
- **Query-parameters vereist:** De `bemiddelingspecificatieID` en de `agbcode` moeten aanwezig zijn in de query
- **Toegangsvoorwaarde:**  Er is alleen toegang als aan alle volgende voorwaarden is voldaan:
  - De parameter `bemiddelingspecificatieID` is aanwezig in de query;
  - De parameter `agbcode` is aanwezig in de query;
  - De **access-token** bevat een geldige `agbcode` van de zorgaanbieder;
  - De in de query meegegeven `agbcode` komt overeen met de `agbcode` in de access-token;


### Resultaat

> Toegang tot het Bemiddelingsregister via query [[QBR-0001-ZA|QBR-0001-ZA.graphqlgraphql]] is **alleen toegestaan** als:
>
> - Parameter **`bemiddelingspecificatieID`** is meegegeven in de query
> - Parameter **`agbcode`** is meegegeven in de query
> - De access-token bevat een geldige **`agbcode`**
> - De in de query meegegeven `agbcode` komt overeen met de `agbcode` in de access-token; 
> 
> Als aan alle voorwaarden is voldaan, mogen de nodes `Bemiddelingspecificatie`, `Bemiddeling` en `Client` die horen bij deze `Bemiddelingspecificatie` direct worden opgevraagd.


## Toegangscontrole-flows Zorgaanbieder: QBR-0001-ZA.graphql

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
  indienen: Ontvang QBR-0001-ZA + Access token
  validerenT: Valideer access token
  validerenR: Valideer Request
  checkInput01:Check input aanwezig?
  checkInput01:- BemiddelingspecificatieID
  checkInput01:- Instelling
  checkInput02:Check
  checkInput02:input Instelling matcht 
  checkInput02: waarde in Access token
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
| 3. |De **PDP** controleert op:<br/>1. Of het request voldoet aan de template en er geen ongeoorloofde gegevens worden opgevraagd.<br/>2. Aanwezigheid van de verplichte parameters in het request;<br/>3. Of de **`agbcode`** in request overeenkomt met de waarde in de **`access-token`**;<br/><br/>Is aan alle voorwaarden voldaan?<br/> - **Ja** →  Ga verder naar stap 4<br/>- **Nee** → *Einde proces (geen toegang.)*   |
| 4. | De zorgaanbieder krijgt toegang tot het bemiddelingsregister.|
| 5. | *Einde* |


## Toegangscontrole PIP:
```gql
nvt

```

## Bron

- Canoniek: [docs/bemiddelingsregister/bemiddelingsregister-1_1/toegangscontrole/UCBR-0001-toegangscontrole.md](https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/bemiddelingsregister/bemiddelingsregister-1_1/toegangscontrole/UCBR-0001-toegangscontrole.md)
- Opgehaald: 2026-12-22
