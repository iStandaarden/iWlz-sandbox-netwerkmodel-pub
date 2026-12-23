---
type: afsprakenstelsel
titel: Afsprakenstelsel iWlz-netwerkmodel
versie: v1.0.7
ancestors: []
bron-url: https://github.com/iStandaarden/Afsprakenstelsel-iWlz/blob/d2e975c46ea35e692c1dd45fd1f5a3f5d8d8ed8a/docs/index.md
site-url: https://istandaarden.github.io/Afsprakenstelsel-iWlz/v1.0.7/
bron-opgehaald: "2026-12-22"
tags:
  - iwlz
  - afsprakenstelsel
---

# Afsprakenstelsel iWlz-netwerkmodel

> [!info] Versie: *20-11-2026* | Status: *Definitief* | [[Release-notes|Release notes]]


> [!note]- Toelichting
>
> Dit is de introductiepagina van het Afsprakenstelsel iWlz-netwerkmodel. 
>
> Het iWlz-netwerkmodel biedt zorgaanbieders, zorgkantoren en andere partijen die actief zijn in de langdurige zorg de mogelijkheid om zorgadministratieve gegevens direct bij de bron te raadplegen. Deze gegevens worden opgeslagen bij de bronhouder en zijn beschikbaar voor aangesloten partijen (afnemers). Met de invoering van het iWlz netwerkmodel beogen partijen in de langdurige zorg de administratieve lasten te verminderen, de informatiepositie van cliënten te verbeteren en de kwaliteit van de dienstverlening te verhogen. 
>
> Het afsprakenstelsel heeft als doel deelnemers aan het iWlz-netwerkmodel op een uniforme en eenduidige wijze te informeren over de geldende afspraken, procedures en regels. Het vormt daarmee de basis voor samenwerking en gegevensuitwisseling binnen het iWlz-netwerkmodel. 

> [!warning]- Incrementele implementatie
>
> Het iWlz-netwerkmodel wordt incrementeel geïmplementeerd aan de hand van het Afsprakenstelsel iWlz-netwerkmodel. Het eerste deel dat is geïmplementeerd is het Indicatieregister. Het tweede deel is het Bemiddelingsregister, wat naar verwachting per april 2026 operationeel wordt. 
>
> De implementatie van het iWlz-netwerkmodel vindt incrementeel plaats aan de hand van het afsprakenstelsel. Het eerste onderdeel dat in gebruik is genomen, betreft het Indicatieregister. Het tweede onderdeel, het Bemiddelingsregister, wordt naar verwachting in april 2026 operationeel. Deze versie van het Afsprakenstelsel iWlz-netwerkmodel is geactualiseerd ten behoeve van de implementatie van het Bemiddelingsregister. 
>
> Per artikel wordt indien relevant aangegeven welke onderdelen nog niet van toepassing zijn. Bij iedere volgende implementatiestap wordt het afsprakenstelsel geactualiseerd zodat duidelijk is welke onderdelen worden toegevoegd. 


## 1. Leeswijzer

Het Afsprakenstelsel iWlz-netwerkmodel is opgebouwd uit verschillende lagen die de afspraken beschrijven die nodig zijn voor de totstandkoming, het uitvoeren en het beheer van het iWlz-netwerkmodel. Het [Nictiz interoperabiliteitsmodel](https://nictiz.nl/wat-we-doen/zorginformatiestelsel/interoperabiliteit/ "https://nictiz.nl/wat-we-doen/zorginformatiestelsel/interoperabiliteit/") is als basis voor deze structuur gekozen. Van boven naar onder worden de onderwerpen steeds specifieker. Het afsprakenstelsel bestaat uit de volgende lagen:

* **Inleiding:** In deze laag wordt een beschrijving gegeven van de achtergrond en context van het iWlz-netwerkmodel. Ook worden de aanvullende afspraken op het convenant besproken en de begrippenlijst weergegeven.
* **Organisatiebeleid:** Deze laag beschrijft de randvoorwaarden en ontwerpkeuzes die bij het opstellen van het Afsprakenstelsel iWlz-netwerkmodel zijn gehanteerd en geeft inzicht in de hieruit voortvloeiende architectuur. Daarnaast bevat deze laag informatie over de rollen van deelnemers aan het iWlz-netwerkmodel en beschrijft de laag afspraken over de ontwikkeling en het beheer van het iWlz-netwerkmodel in de vorm van serviceafspraken.
* **Proces:** Deze laag beschrijft het iWlz zorgadministratieve proces aan de hand van de netwerkfuncties en het procesmodel.
* **Informatie:** Deze laag beschrijft de in het iWlz-netwerkmodel gehanteerde informatiestandaarden.
* **Applicatie:** Deze laag beschrijft de applicaties, diensten en technische afspraken die nodig zijn voor de implementatie van het iWlz-netwerkmodel.
* **IT-infrastructuur:** In deze laag wordt ingegaan op de technische infrastructuur.
* **Uitwisselprofielen:** Deze laag beschrijft de specifieke afspraken die gelden per register. Deze afspraken zijn aanvullend aan de generieke afspraken op de overige lagen.
  

De structuur van het Afsprakenstelsel iWlz-netwerkmodel is hieronder schematisch weergegeven:
![Structuur afsprakenstelsel iWlz-netwerkmodel](https://istandaarden.github.io/Afsprakenstelsel-iWlz/v1.0.7/img/welkom-lagen.png)
Structuur afsprakenstelsel iWlz-netwerkmodel

## 2. Voor wie?

Het Afsprakenstelsel iWlz-netwerkmodel is primair opgesteld voor de volgende doelgroepen:

* Deelnemers - partijen die een rol hebben in het iWlz-netwerkmodel:
  * Centraal administratiekantoor (CAK), Centrum Indicatiestelling Zorg (CIZ), zorgkantoren, zorgaanbieders, Zorginstituut Nederland
* ICT-dienstverleners van deelnemers, zoals:
  * VECOZO
  * Leveranciers van netwerkcomponenten en bronsystemen (o.a. EPD leveranciers)
    
> [!note]
> **N.B.:** Cliënten zijn deelnemers aan het iWlz-netwerkmodel maar het Afsprakenstelsel iWlz-netwerkmodel is niet primair voor deze doelgroep opgesteld.

## 3. Status implementatie iWlz-netwerkmodel

Het iWlz-netwerkmodel wordt incrementeel geïmplementeerd aan de hand van het Afsprakenstelsel iWlz-netwerkmodel. Het eerste deel dat is geïmplementeerd is het Indicatieregister. Vanaf 16-01-2025 is Indicatieregister 2 van toepassing. Voor deze tussenstap is het Afsprakenstelsel iWlz-netwerkmodel bijgewerkt in januari 2025 vanwege een aantal elementaire aanpassingen in de werking van de basisinfrastructuur.

In de [[Release-notes|release notes]] is per artikel aangegeven wat deze wijzigingen zijn. Hierin is ook aangegeven welke artikelen zijn komen te vervallen.

## 4. Navigatietips

* **Afbeeldingen**  
  Veel artikelen bevatten afbeeldingen. Deze zijn te vergroten door op de afbeelding te klikken. Om vervolgens weer terug naar de tekst van het artikel te gaan raden wij aan om op de X rechts bovenaan de afbeelding te klikken (in plaats van de pijltjes in uw internetbrowser te gebruiken).
* **Links openen**  
  Wanneer je een link in een nieuw tabblad wilt openen, houd dan de CTRL-toets (Windows) of Command-toets (macOS) ingedrukt terwijl je op de link klikt.
* **Versie en status artikel**  
  In de release notes is beschreven welke artikelen in deze versie zijn gewijzigd.
  
## 5. Meer informatie

-   __Informatiemodel iStandaarden__

    ---

    In het Informatiemodel iStandaarden liggen de specificaties voor de registers vast. Het model biedt een totaaloverzicht van de lopende releases en van de releases die in ontwikkeling zijn.
    
    Het Informatiemodel iStandaarden bevat ook de specificaties voor de berichtenstandaarden iWlz, iWmo, iJw, iEb en iPgb.
    
    [lees verder](https://informatiemodel.istandaarden.nl/) 

-   __Documentatie Koppelvlakspecificaties__

    ---

    De toegang tot de gegevens in het netwerkmodel verloopt GraphQL. Hiervoor zijn per register GraphQL specificaties opgesteld. De documentatie bij deze technische specificaties en notificaties is te vinden op de Documentatie Koppelvlakspecificaties site.

    [lees verder](https://istandaarden.github.io/koppelvlakspecificatie-netwerkmodel/)


-   __Portaal voor iStandaarden in de Zorg en Ondersteuning__

    ---

    Alles over **iStandaarden**: van beheer, governance en samenwerking met de keten tot het informatiemodel voor veilige en eenduidige gegevensuitwisseling in de zorg.

    [lees verder](https://www.istandaarden.nl)

-   __Het Netwerkmodel__

    ---

    Het Netwerkmodel iWlz vervangt het huidige berichtenverkeer binnen de Wlz. Gegevens blijven bij de bron en zijn beschikbaar voor geautoriseerde partijen: betrouwbaar en actueel. Lees er meer over op de website van iStandaarden.

    [lees verder](https://www.istandaarden.nl/algemeen/map/netwerkmodel)


---  

[Terug](https://istandaarden.github.io/current/) naar *Aanvullende documentatie Netwerkmodel*


## 6. Colofon

| Titel | Afsprakenstelsel iWlz-netwerkmodel |
| :-- | :-- |
| Publicatiedatum | ga naar [[Versiebeheer]]  voor de laatste publicatiedatum|
| Auteurs | Het Afsprakenstelsel iWlz-netwerkmodel is opgesteld door het Actieprogramma iWlz in samenwerking met technisch en inhoudelijk experts, beleidsmedewerkers en juristen van betrokken partijen. |
| Contact | Zorginstituut Nederland Postbus 320 1110 AH Diemen |

## Bron

- Canoniek: [docs/index.md](https://github.com/iStandaarden/Afsprakenstelsel-iWlz/blob/d2e975c46ea35e692c1dd45fd1f5a3f5d8d8ed8a/docs/index.md)
- Gepubliceerd: <https://istandaarden.github.io/Afsprakenstelsel-iWlz/v1.0.7/>
- Versie: v1.0.7
- Opgehaald: 2026-12-22
