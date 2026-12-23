---
type: raadplegen-overzicht
model: indicatieregister-3
titel: Raadplegen indicatieregister-3
bron-url: https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/indicatieregister/indicatieregister-3/raadplegen/index.md
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - indicatieregister-3
  - raadplegen
productset-status: toekomst
actieve-tegenhanger: "[[indicatieregister-2/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Indicatieregister 3** — nog niet in productie. Actieve versie: **[[indicatieregister-2/README|Indicatieregister 2]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Raadplegen Indicatieregister 3

De use-cases voor het raadplegen van het Indicatieregister per rol en bijbehorende beschrijving van de toegangscontrole door de PDP. 

```mermaid
---
config:
  theme: mc
  look: classic
  layout: elk
---
flowchart LR
 subgraph s1["PDP"]
          P["toegangscontrole"]
 end
 subgraph s2["Indicatieregister"]
          B["Resource"]
  end
    A["Raadpleger"] --> R
    R["Use-case<br>Raadplegen"] --> P
    P --> B
    B@{ shape: terminal}
    P@{ shape: terminal}
    A@{ shape: rounded}
    R@{ shape: rounded}
    
```

> [!info]
> Ga naar [Leeswijzer](https://istandaarden.github.io/koppelvlakspecificatie-netwerkmodel/v1.0.2/leeswijzer/) voor de algemene toelichting over het onderdeel Raadplegen.

## Use-cases
Kies een use-case voor de beschrijving van het raadplegen of controleren van de toegang van die raadpleging.

### Zorgaanbieder

| Doel | toelichting | raadplegen | toegangscontrole | Sinds |
| :-- |:-- | :-- | :-- | :-- |
| Wlz Indicatie raadplegen | **Als** zorgaanbieder die betrokken is bij het leveren van zorg, **wil ik** de Wlz Indicatie raadplegen van de client waar ik een bemiddelingsspecificatie heb, **zodat** ik inzicht heb in de geïndiceerde zorg  | [[UCIR-0002\|UCIR-0002-raadplegen]] | [[UCIR-0002-toegangscontrole]] |  [![IDR2](https://img.shields.io/badge/IDR-2-6aa549?style=flat-square)]() |


### Zorgkantoor

| Doel | toelichting | raadplegen | toegangscontrole | Sinds |
| :-- |:-- | :-- | :-- | :-- |
|  Wlz Indicatie raadplegen door **Initieel** verantwoordelijk zorgkantoor | **Als** zorgkantoor dat initieel verantwoordelijk is voor de client en zorgt voor de bemiddeling van zorg, **wil ik** de Wlz Indicatie raadplegen van de client, **zodat** ik inzicht heb in de geïndiceerde zorg. | [[UCIR-0001\|UCIR-0001-raadplegen]] | [[UCIR-0001-toegangscontrole]] | [![IDR2](https://img.shields.io/badge/IDR-2-6aa549?style=flat-square)]() | 
|  Wlz Indicatie raadplegen na dossieroverdracht | **Als** zorgkantoor dat de client krijgt overgedragen van het huidige verantwoordelijke zorgkantoor , **wil ik** de Wlz Indicatie raadplegen van de client, **zodat** ik inzicht heb in de geïndiceerde zorg. | [[UCIR-0003\|UCIR-0003-raadplegen]] | [[UCIR-0003-toegangscontrole]] | [![IDR2](https://img.shields.io/badge/IDR-2-6aa549?style=flat-square)]() |
|  Wlz Indicatie raadplegen bovenregionaal betrokken | **Als** zorgkantoor dat bovenregionaal betrokken is bij de uitvoering van zorg , **wil ik** de Wlz Indicatie raadplegen van de client, **zodat** ik inzicht heb in de geïndiceerde zorg. | [[UCIR-0004\|UCIR-0004-raadplegen]] | [[UCIR-0004-toegangscontrole]] | [![IDR2](https://img.shields.io/badge/IDR-2-6aa549?style=flat-square)]() | 
| WlzIndicatieID opvragen | **Als** zorgkantoor dat door dossieroverdracht via het berichtenverkeer (ZK31) een client krijgt overgedragen, **wil ik** de WlzIndicatieID raadplegen van de client, **zodat** ik de client kan bemiddelen | [[UCIR-0005\|UCIR-0005-raadplegen]] | [[UCIR-0005-toegangscontrole]] | [![IDR2](https://img.shields.io/badge/IDR-2-6aa549?style=flat-square)]() |

## Bron

- Canoniek: [docs/indicatieregister/indicatieregister-3/raadplegen/index.md](https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/indicatieregister/indicatieregister-3/raadplegen/index.md)
- Opgehaald: 2026-12-22
