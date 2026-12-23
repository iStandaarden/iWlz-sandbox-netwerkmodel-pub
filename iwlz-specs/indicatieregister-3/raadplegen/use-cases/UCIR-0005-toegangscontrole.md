---
code: UCIR-0005
type: toegangscontrole
model: indicatieregister-3
actor: Zorgkantoor
gepaard-met: "[[UCIR-0005]]"
bron-url: https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/indicatieregister/indicatieregister-3/toegangscontrole/UCIR-0005-toegangscontrole.md
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - indicatieregister-3
  - toegangscontrole
  - zorgkantoor
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Toegangscontrole: Raadplegen van WlzIndicatieID door nieuw verantwoordelijk zorgkantoor via ZK31 (UCIR-0005)

Beschrijving van de **toegangscontrole** door de Policy Decision Point (PDP) en indien van toepassing Policy Information Point (PIP). 

N.b. Het valideren van de Acces-token door de PEP is geen onderdeel van deze beschrijving. 

## Toegangscontrole PDP

### Subject
- **Entiteit:** Zorgkantoor, dat verantwoordelijk wordt door overdracht (ZK31)
- **Kenmerk:** In bezit van een acces-token met daarin eigen `uzovicode`.

### Action
- **Type:** `raadplegen` (read)
- **Omschrijving:** Uitvoeren van GraphQl-query [[QIR-0005-ZKn|'QIR-0005-ZKn.graphqlgraphql]] op het Indicatieregister door een zorgkantoor

### Resource
- **Type:** `WlzIndicatie register`  
- **ID:** `bsn`, `besluitnummer` 
- **Beperking:** Alleen toegang tot gegevens van de Wlz-indicatie waarvoor het zorgkantoor door dossieroverdracht verantwoordelijk is geworden. 
- **Inhoud:** Alle nodes in het GraphQl-schema die horen bij deze indicatie mogen worden opgevraagd. 

### Context
- **Query-parameters vereist:** Het `bsn`, `besluitnummer`, `afgiftedatum` en `ingangsdatum` moeten zijn meegegeven in de query. 
- **Toegangsvoorwaarde:** Er is alleen toegang als aan alle volgende voorwaarden is voldaan:
    - De vereiste parameters zijn aanwezig in de query;
    - De acces-token bevat een geldige `uzovicode`van het zorgkantoor
    
### Resultaat 

> Toegang tot het Indicatieregister via query [[QIR-0005-ZKn|'QIR-0005-ZKn.graphqlgraphql]] is **alleen toegestaan** als:
>
>- de relevante parameters aanwezig zijn in de query;
>- de acces-token bevat een geldige `uzovicode`;
>
> Indien aan deze voorwaarden is voldaan, mogen alle bijbehorende GraphQL-nodes worden opgevraagd conform de structuur van de query-template.

# Toegangscontrole-flows Zorgkantoor nieuw verantwoordelijk: QIR-0005-ZKn.graphql

Beschrijving van het autorisatieprocces door de PEP.

**schematisch**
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

    check01 --> error:nee
    check01 --> access:ja
    
    error
    access
    }

  }

  error --> [*]
  access --> resource
  resource --> [*]
  
  PEP:Autorisatie controle PEP
  PDP:Toegangscontrole PDP
  indienen: Ontvang QIR-0005-ZKn + Access token
  validerenT: Valideer access token
  validerenR: Valideer Request
  checkInput01:bsn, besluitnummer, afgiftedatum en ingangsdatum aanwezig?
  error:geen toegang tot Resource

  access:toegang tot Resource
  resource: Query mag door naar Indicatieregister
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
| 3. |De **PDP** controleert op:</br><ol><li>Of het request voldoet aan de template en er geen ongeoorloofde gegevens worden opgevraagd.<li> Aanwezigheid van de verplichte parameters in het request;</ol>Is aan alle voorwaarden voldaan?<br/> - **Ja** → Toegang tot de resource: stap 4<br/>- **Nee** → geen toegang tot de resource - *Einde proces (geen toegang.)* |  
| 4. | Het zorgkantoor krijgt toegang tot alle entiteiten die bij de Wlz-indicatie horen. |
| 5. | *Einde* |

**Controle query PIP:**
```gql
niet van toepassing

```

## Bron

- Canoniek: [docs/indicatieregister/indicatieregister-3/toegangscontrole/UCIR-0005-toegangscontrole.md](https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/indicatieregister/indicatieregister-3/toegangscontrole/UCIR-0005-toegangscontrole.md)
- Opgehaald: 2026-12-22
