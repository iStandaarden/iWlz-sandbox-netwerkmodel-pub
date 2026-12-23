---
type: raadplegen-overzicht
model: leveringsregister-1
titel: Raadplegen leveringsregister-1
bron-url: https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/leveringsregister/leveringsregister-1/raadplegen/index.md
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - leveringsregister-1
  - raadplegen
productset-status: actief
---

# Raadplegen Leveringsregister 

> [!warning]
> Release Candidate 1 - 29-01-2029
> Hieronder staan de eerste beschrijvingen van de basis raadplegingen op het Leveringsregister.
>
> Waar mogelijk is er een raadpleeg use-case en toegangscontrole beschrijving beschikbaar. Waar dat nog ontbreekt volgen ze zo snel mogelijk maar dat is afhankelijk of de raadpleging technisch mogelijk is rekeninghoudend met de vereiste toegangscontrole. Dit kan leiden tot aanpassing van de query en aanpassing van het schema. Daar waar dit speelt is dat afzonderlijk aangegeven. 


De use-cases voor het raadplegen van het Leveringsregister per rol en bijbehorende beschrijving van de toegangscontrole door de PDP. 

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
 subgraph s2["Leveringsregister"]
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

### Aanbieder
| Doel | toelichting | raadplegen | toegangscontrole | Sinds |
| :--- | :--- | :--- | :--- | :-- |
| Status levering andere aanbieder | **Als** aanbieder **wil ik** voor het leveren van zorg of ondersteuning gegevens over de status van de levering van de zorg of ondersteuning raadplegen die horen bij de (informatieve) toewijzingen (bemiddelingspecificaties) van andere aanbieders **zodat ik** het volledige inzicht heb in de leveringen en levering beter kan afstemmen. | [[UCLR-0001\|UCLR-0001-raadplegen]] *(concept)* | [[UCLR-0001-toegangscontrole]] *(concept)* |  [![LVR1](https://img.shields.io/badge/LVR-1-a5c991?style=flat-square)]() |
| VerzoekAanbieder en Verzoek | **Als** aanbieder die een notificatie over `VerzoekAanbieder` heeft ontvangen, **wil ik** VerzoekAanbieder, het bijbehorende Verzoek en de cliënt kunnen raadplegen, zodat ik op de hoogte ben van de aanvraag voor een toewijzing. | [[UCLR-0002\|UCLR-0002-raadplegen]] *(concept)* | [[UCLR-0002-toegangscontrole]] *(concept)* | [![LVR1](https://img.shields.io/badge/LVR-1-a5c991?style=flat-square)]() |  

### Zorgkantoor
| Doel | toelichting | raadplegen | toegangscontrole | Sinds |
| :--- | :--- | :--- | :--- | :--- |
| Nieuwe of Gewijzigde Leveringperiode | **Als** zorgkantoor **wil ik** de status van de Leveringsperiode raadplegen (naar aanleiding van de notificatie die ik heb ontvangen) **zodat ik** de zorgstatus van een toewijzing (bemiddelingspecificatie) kan beoordelen. | [[UCLR-0006\|UCLR-0006-raadplegen]] *(concept)* | [[UCLR-0006-toegangscontrole]] *(concept)* | [![LVR1](https://img.shields.io/badge/LVR-1-a5c991?style=flat-square)]() |
| Nieuwe of Gewijzigde Uitstelperiode | **Als** zorgkantoor **wil ik** de status van de Uitstelperiode raadplegen (naar aanleiding van de notificatie die ik heb ontvangen) **zodat ik** de zorgstatus van een toewijzing (bemiddelingspecificatie) kan beoordelen. | [[UCLR-0007\|UCLR-0007-raadplegen]] *(concept)* | [[UCLR-0007-toegangscontrole]] *(concept)* | [![LVR1](https://img.shields.io/badge/LVR-1-a5c991?style=flat-square)]() |
| Nieuw of Gewijzigd Afstel | **Als** zorgkantoor **wil ik** de status van de Afstel raadplegen (naar aanleiding van de notificatie die ik heb ontvangen) **zodat ik** de zorgstatus van een toewijzing (bemiddelingspecificatie) kan beoordelen. | [[UCLR-0008\|UCLR-0008-raadplegen]] *(concept)* | [[UCLR-0008-toegangscontrole]] *(concept)* | [![LVR1](https://img.shields.io/badge/LVR-1-a5c991?style=flat-square)]() |
| Nieuw of Gewijzigd Verzoek | **Als** verantwoordelijk zorgkantoor **wil ik** het Verzoek en bijbehorende VerzoekAanbieders kunnen raadplegen **zodat ik** de client naar de juiste zorg kan toeleiden. | [[UCLR-0004\|UCLR-0004-raadplegen]] *(concept)* | [[UCLR-0004-toegangscontrole]] *(concept)*  | [![LVR1](https://img.shields.io/badge/LVR-1-a5c991?style=flat-square)]() |
| Status Levering van informatieve bemiddelingspecificaties | **Als**  uitvoerend zorgkantoor **wil ik** de status van de levering kunnen raadplegen horend bij een informatieve toewijzing (bemiddelingspecificaties), **zodat ik** inzicht heb in de leveringen die horen bij de (informatieve) toewijzingen van andere zorgaanbieders/zorgkantoren. | [[UCLR-0009\|UCLR-0009-raadplegen]] *(concept)*  | [[UCLR-0009-toegangscontrole\|UCLR-0009-toegangscontole]] *(concept)* | [![LVR1](https://img.shields.io/badge/LVR-1-a5c991?style=flat-square)]() |
| Status Behandelperiode | **Als** (uitvoerend) zorgkantoor **wil ik** de status van de de behandelingperiode raadplegen, (na notificatie) door het zorgkantoor, **zodat ik** inzicht heb in de actuele status van de behandelperiode. | [[UCLR-0010\|UCLR-0010-raadplegen]] *(concept)* | [[UCLR-0010-toegangscontrole]] *(concept)* | [![LVR1](https://img.shields.io/badge/LVR-1-a5c991?style=flat-square)]() |

## Bron

- Canoniek: [docs/leveringsregister/leveringsregister-1/raadplegen/index.md](https://github.com/iStandaarden/koppelvlakspecificatie-netwerkmodel/blob/f03d0545b9bd6c919f24d2ab933c236b49dbbe70/docs/leveringsregister/leveringsregister-1/raadplegen/index.md)
- Opgehaald: 2026-12-22
