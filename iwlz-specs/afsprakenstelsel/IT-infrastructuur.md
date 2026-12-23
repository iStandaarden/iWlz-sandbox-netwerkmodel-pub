---
type: afsprakenstelsel
titel: IT-Infrastructuur
versie: v1.0.7
ancestors:
  - Afsprakenstelsel iWlz-netwerkmodel
bron-url: https://github.com/iStandaarden/Afsprakenstelsel-iWlz/blob/d2e975c46ea35e692c1dd45fd1f5a3f5d8d8ed8a/docs/it-infrastructuur/index.md
site-url: https://istandaarden.github.io/Afsprakenstelsel-iWlz/v1.0.7/it-infrastructuur/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - afsprakenstelsel
---

# IT-Infrastructuur

> [!note] Plek in afsprakenstelsel
> Afsprakenstelsel iWlz-netwerkmodel → **IT-Infrastructuur**

**Inleiding**  
In dit hoofdstuk zijn de technische afspraken vastgelegd die noodzakelijk zijn om het iWlz-netwerkmodel betrouwbaar en veilig te laten functioneren.

Het uitgangspunt is dat het iWlz-netwerkmodel zoveel mogelijk aansluit bij reeds bestaande en breed gedragen standaarden op het gebied van netwerkcommunicatie, beveiliging, identificatie, monitoring en logging.

Dit hoofdstuk bevat onder andere de volgende onderdelen:



-   __Identificatie & authenticatie__

    ---

    Dit artikel beschrijft hoe entiteiten in het iWlz-netwerkmodel van een verifieerbare identiteit worden voorzien. De entiteiten die hieronder vallen zijn deelnemers en dienstverleners die namens deze deelnemers optreden. De identiteit wordt verifieerbaar door gebruik te maken van sleutelmateriaal.

    [[Identificatie-en-authenticatie|lees verder]]

-   __Netwerk__

    ---

    Alle communicatie binnen het iWlz-netwerkmodel vindt plaats via internet, er wordt dus geen gebruik gemaakt van private netwerken. Gezien de gevoelige aard van de gegevens zijn alle deelnemers aan het iWlz netwerk verplicht gebruik te maken van DNSSEC.

    [[Netwerk|lees verder]]

-   __Logging__

    ---

    Binnen het iWlz-netwerkmodel is gestandaardiseerde tracelogging verplicht. Het doel hiervan is om transacties en gebeurtenissen in de keten end-to-end te kunnen volgen en analyseren. Hiermee kan sneller worden vastgesteld waar een fout optreedt, hoe een verzoek zich door het netwerk beweegt en welke partijen betrokken zijn.

    [[Logging|lees verder]]


> [!info]
>
> Afspraken over beschikbaarheid, responstijden en ondersteuning zijn opgenomen in het hoofdstuk [[Serviceafspraken|Organisatiebeleid > Serviceafspraken]].

## Bron

- Canoniek: [docs/it-infrastructuur/index.md](https://github.com/iStandaarden/Afsprakenstelsel-iWlz/blob/d2e975c46ea35e692c1dd45fd1f5a3f5d8d8ed8a/docs/it-infrastructuur/index.md)
- Gepubliceerd: <https://istandaarden.github.io/Afsprakenstelsel-iWlz/v1.0.7/it-infrastructuur/>
- Versie: v1.0.7
- Opgehaald: 2026-12-22
