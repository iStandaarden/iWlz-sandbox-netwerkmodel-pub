---
type: raadplegen-overzicht
model: bemiddelingsregister-1.1
titel: Raadplegen bemiddelingsregister-1.1
bron-url: https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/bemiddelingsregister/bemiddelingsregister-1_1/raadplegen/index.md
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - bemiddelingsregister-1.1
  - raadplegen
productset-status: toekomst
actieve-tegenhanger: "[[bemiddelingsregister-1/README]]"
---

> [!warning] Toekomstige versie
> Dit artefact hoort bij **Bemiddelingsregister 1.1** — nog niet in productie. Actieve versie: **[[bemiddelingsregister-1/README|Bemiddelingsregister 1]]**.
> Upstream-status laatst gecontroleerd: 2026-12-22.

# Raadplegen Bemiddelingsregister 2


De use-cases voor het raadplegen van het Bemiddelingsregister per rol en bijbehorende beschrijving van de toegangscontrole door de PDP. 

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
 subgraph s2["Bemiddelingsregister"]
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

### CIZ
| Doel | toelichting | raadplegen | toegangscontrole | Sinds |
| :-- |:-- | :-- | :-- | :-- |
| Bij Indicatie betrokken zorgkantoren raadplegen | **Als** CIZ, **wil ik** bij wijzigingen in een Wlz-indicatie het bemiddelingsregister kunnen raadplegen, **zodat** ik de betrokken zorgkantoren tijdig kan informeren over de wijziging. | [[UCBR-0010\|UCBR-0010-raadplegen]] | [[UCBR-0010-toegangscontrole]] |  [![BMR1](https://img.shields.io/badge/BMR-1-88b76d?style=flat-square)]() | 
| Bij indicatie betrokken uitvoerende zorgkantoren raadplegen | **Als** CIZ, **wil ik** bij wijzigingen in VervallenGeldigheid het bemiddelingsregister raadplegen, **zodat** ik de betrokken uitvoerende zorgkantoren tijdig kan informeren over de wijziging. | [[UCBR-0011\|UCBR-0011-raadplegen]] | [[UCBR-0011-toegangscontrole]] | [![BMR1](https://img.shields.io/badge/BMR-1-88b76d?style=flat-square)]() | 

### Zorgaanbieder
| Doel | toelichting | raadplegen | toegangscontrole | Sinds |
| :-- |:-- | :-- | :-- | :-- |
| Eigen toewijzing (na notificatie) | **Als** zorgaanbieder die betrokken is bij het leveren van zorg, **wil ik** mijn eigen bemiddelingsspecificatie (toewijzing) kunnen raadplegen, **zodat** ik inzicht heb in de zorgtoewijzingen die op mij van toepassing zijn. | [[UCBR-0001\|UCBR-0001-raadplegen]] | [[UCBR-0001-toegangscontrole]] |  [![BMR1](https://img.shields.io/badge/BMR-1-88b76d?style=flat-square)]() | 
| Complete overzicht  | **Als** zorgaanbieder die betrokken is bij het leveren van zorg, **wil ik** naast mijn eigen toewijzing ook de toewijzing(en) van de andere betrokken aanbieder(s) raadplegen, de contactgegevens van de client en contactpersoon en de regiehouder **zodat** ik het volledige inzicht heb in overlappende toewijzingen of informatieve zorgtoewijzingen, en zorgverlening beter kan afstemmen. | [[UCBR-0002_3\|UCBR-0002_3-raadplegen]] | [[UCBR-0002_3-toegangscontrole\|UCBR-002_3-toegangscontrole]] | [![BMR1](https://img.shields.io/badge/BMR-1-88b76d?style=flat-square)]() | 
| Regiehouder rol en periode (na notificatie) | **Als** zorgaanbieder die een notificatie over `regiehouder` heeft ontvangen, **wil ik** de rol, de geldigheidsperiode, de bijbehorende bemiddeling en de cliënt kunnen raadplegen, **zodat** ik mijn taken als regiehouder correct en tijdig kan uitvoeren. | [[UCBR-0009\|UCBR-0009-raadplegen]] | [[UCBR-0009-toegangscontrole]] | [![BMR1](https://img.shields.io/badge/BMR-1-88b76d?style=flat-square)]() | 


### Zorgkantoor
| Doel | toelichting | raadplegen | toegangscontrole | Sinds |
| :-- |:-- | :-- | :-- | :-- |
| Toewijzing als uitvoerend (bovenregionaal) zorgkantoor (na notificatie) | **Als** (bovenregionaal) zorgkantoor dat een contract heeft met een zorgaanbieder die betrokken is bij het leveren van zorg, **wil ik** de bemiddelingsspecificatie (toewijzing) van die aanbieder kunnen raadplegen, **zodat** ik inzicht heb in de zorg die door deze aanbieder geleverd moet worden. | [[UCBR-0004\|UCBR-0004-raadplegen]] | [[UCBR-0004-toegangscontrole]] | [![BMR1](https://img.shields.io/badge/BMR-1-88b76d?style=flat-square)]() | 
| Complete overzicht als uitvoerend (bovenregionaal) zorgkantoor | **Als** (bovenregionaal) zorgkantoor dat een contract heeft met een zorgaanbieder die betrokken is bij het leveren van zorg, **wil ik** naast de toewijzing van de door mij gecontracteerde zorgaanbieder ook de toewijzing(en) van andere betrokken aanbieder(s) kunnen raadplegen, evenals de contactgegevens van de cliënt, diens contactpersoon en de regiehouder, **zodat** ik volledig inzicht heb in de betrokken partijen en de situatie van de cliënt. | [[UCBR-0005_6\|UCBR-0005_6-raadplegen]] | [[UCBR-0005_6-toegangscontrole\|UCBR-0005_6-toeganscontrole]] |  [![BMR1](https://img.shields.io/badge/BMR-1-88b76d?style=flat-square)]() | 
| Dossieroverdracht (na notificatie) | **Als** (nieuw verantwoordelijk) zorgkantoor die een client krijgt overgedragen van een ander zorgkantoor, **wil ik** de overgedragen client en de toegewezen zorg aan de client raadplegen, **zodat** ik de verantwoordelijkheid over de client zorgvuldig kan overnemen. | [[UCBR-0007\|UCBR-0007-raadplegen]] | [[UCBR-0007-toegangscontrole]] |  [![BMR1](https://img.shields.io/badge/BMR-1-88b76d?style=flat-square)]() | 
| Complete dossieroverdracht | **Als** (nieuwe verantwoordelijk) zorgkantoor dat een cliënt overgedragen krijgt van een ander zorgkantoor, **wil ik** naast de zorg ook de contactgegevens en regiehouder raadplegen, **zodat** ik inzage heb in het volledige overgedragen dossier  |  [[UCBR-0008\|UCBR-0008-raadplegen]] | [[UCBR-0008-toegangscontrole]] | [![BMR1](https://img.shields.io/badge/BMR-1-88b76d?style=flat-square)]() | 
| Informatieve toewijzing als uitvoerend (bovenregionaal) zorgkantoor (na notificatie) | **Als** (bovenregionaal) uitvoerend zorgkantoor, **wil ik** de bemiddelingsspecificatie (toewijzing) raadplegen die niet van mijzelf is maar waar ik wel bij betrokken ben en ik een *informatieve* notificatie over ontvangen heb, **zodat** ik inzicht heb in de zorg die door deze aanbieder geleverd moet worden. | [[UCBR-0012\|UCBR-0012-raadplegen]] | [[UCBR-0012-toegangscontrole]] | [![BMR1.1](https://img.shields.io/badge/BMR-1.1-88b76d?style=flat-square)]() | 
| Actuele Regiehouder informatie (na notificatie) | **Als** (bovenregionaal) uitvoerend zorgkantoor, **wil ik** de regiehouder informatie raadplegen, **zodat** ik een actueel inzicht heb in de zorg situatie van een client. | [[UCBR-0013\|UCBR-0013-raadplegen]] | [[UCBR-0013-toegangscontrole]] | [![BMR1.1](https://img.shields.io/badge/BMR-1.1-88b76d?style=flat-square)]() |

## Bron

- Canoniek: [docs/bemiddelingsregister/bemiddelingsregister-1_1/raadplegen/index.md](https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/bemiddelingsregister/bemiddelingsregister-1_1/raadplegen/index.md)
- Opgehaald: 2026-12-22
