---
type: afsprakenstelsel
titel: Applicatiecomponenten
confluence-id: "23070881"
versie: 5
laatst-gewijzigd: "2025-12-17T16:47:43.196Z"
ancestors:
  - Afsprakenstelsel iWlz-netwerkmodel
  - Applicatie
bron-url: https://wlz.atlassian.net/wiki/spaces/IWLZAS/pages/23070881/Applicatiecomponenten
bron-opgehaald: "2026-10-07"
tags:
  - iwlz
  - afsprakenstelsel
---

# Applicatiecomponenten

> [!note] Plek in afsprakenstelsel
> Afsprakenstelsel iWlz-netwerkmodel → Applicatie → **Applicatiecomponenten**

`VERSIE: 17-12-2025` `STATUS: DEFINITIEF`
**Inhoudsopgave:**
# 1. Inleiding
In dit artikel worden de applicatiecomponenten in het iWlz-netwerkmodel beschreven. Hiermee wordt concreet gemaakt welke generieke afspraken voor de applicatiecomponenten in het iWlz-netwerkmodel van toepassing zijn. De volgende onderwerpen komen hierbij aan bod:
1. Systeemrollen
2. Applicatiecomponenten
3. Technische specificaties
4. iWlz-datastation
5. Dienstverleners
De kenmerken die specifiek zijn voor een bepaald register/uitwisselprofiel worden niet in dit artikel maar in de blauwe laag ‘Uitwisselprofielen/registers’ beschreven (zie lagenmodel Afsprakenstelsel).
# 2. Systeemrollen
Het op een veilige en betrouwbare manier delen van iWlz-gegevens met behulp van registers stelt eisen aan de structuur van het iWlz-netwerkmodel. Deze eisen zijn, zoals eerder aangegeven in artikel [Rollen en deelnemers](/wiki/spaces/IWLZAS/pages/23070314/Rollen+en+deelnemers) , gekoppeld aan de DIZRA-systeemrollen. De systeemrollen zijn in het artikel [Architectuur](/wiki/spaces/IWLZAS/pages/23070038/Architectuur)  gegroepeerd in de volgende bouwstenen:
- Primaire systeemrollenBronhouder AfnemerGegevensregisseurGezondheidsregisseur
  - Bronhouder
  - Afnemer
  - Gegevensregisseur
  - Gezondheidsregisseur
- VertrouwenVertrouwensleverancier Ledenadministratie Bevoegde uitgever van verklaringen
  - Vertrouwensleverancier
  - Ledenadministratie
  - Bevoegde uitgever van verklaringen
- VindbaarheidGegevensgids
  - Gegevensgids
- BeheerStelselbeheerder  Verzekeraar betrouwbaarheidOperationeel netwerkbeheerder
  - Stelselbeheerder
  - Verzekeraar betrouwbaarheid
  - Operationeel netwerkbeheerder
In het onderstaande figuur zijn de registers, bouwstenen en systeemrollen schematisch weergegeven.
![Overzicht bouwstenen en systeemrollen.PNG](https://wlz.atlassian.net/wiki/download/thumbnails/23070881/Overzicht%20bouwstenen%20en%20systeemrollen.PNG?version=1&modificationDate=1765899847625&cacheVersion=1&api=v2&width=780&height=438)De functionele uitwerking van deze bouwstenen en systeemrollen is opgenomen in het artikel [Architectuur](/wiki/spaces/IWLZAS/pages/23070038/Architectuur) . Een gedetailleerde beschrijving van de systeemrollen is opgenomen in het artikel [Rollen en deelnemers](/wiki/spaces/IWLZAS/pages/23070314/Rollen+en+deelnemers) .
De systeemrollen geven inzicht in de verschillende verantwoordelijkheden maar beschrijven niet op welke wijze deze verantwoordelijkheden technisch worden gerealiseerd. In de volgende paragraaf worden de applicatiecomponenten beschreven.
## 2.1 Systeemrollen Indicatie- en bemiddelingsregister
Het iWlz-netwerkmodel wordt incrementeel geïmplementeerd. Op dit moment is het Indicatieregister in productie en wordt het bemiddelingsregister gerealiseerd. Een deel van de systeemrollen en applicatiecomponenten heeft hierbij een invulling gekregen of krijgt deze nu. Zij zullen op termijn doorontwikkelen naar een invulling die past in de landelijke ontwikkelingen rond het Gezondheidsinformatiestelsel. De onderstaande figuur toont de Systeemrollen en Applicatiecomponenten die nu actueel zijn.
![Invulling bouwstenen en systeemrollen in implementatiestappen Indicatie- en bemiddelingsregister.PNG](https://wlz.atlassian.net/wiki/download/thumbnails/23070881/Invulling%20bouwstenen%20en%20systeemrollen%20in%20implementatiestappen%20Indicatie-%20en%20bemiddelingsregister.PNG?version=1&modificationDate=1765899847660&cacheVersion=1&api=v2&width=780&height=438)# 3. De applicatiecomponenten
Het technisch realiseren van de verantwoordelijkheden van een systeemrol vindt plaats met behulp van applicatiecomponenten. Hieronder wordt weergegeven welke applicatiecomponenten nodig zijn. Toekomstige invullingen van functies zoals de Lokalisatievoorziening en het Adresboek worden wel genoemd maar worden niet nader uitgewerkt.
![Overzicht applicatiecomponenten.PNG](https://wlz.atlassian.net/wiki/download/thumbnails/23070881/Overzicht%20applicatiecomponenten.PNG?version=1&modificationDate=1765899847676&cacheVersion=1&api=v2&width=733&height=463)In de onderstaande tabel worden de applicatiecomponenten toegelicht. In de toelichting worden voor ieder applicatiecomponent de relevante capabilities opgesomd. Capabilities zijn algemene eigenschappen die applicatiecomponenten nodig hebben om veilige en betrouwbare gegevensuitwisseling tussen de deelnemers aan het iWlz-netwerkmodel mogelijk te maken. De capabilities zijn niet specifiek voor het iWlz-netwerkmodel.
| **Systeemrol** | **Applicatie-component** | **Toelichting** |
|---|---|---|
| Bronhouder & Bevoegde uitgever | Bronsysteem | Het backofficesysteem van de bronhouder.Capabilities: mTLS, OpenAPI, Activity log |
| Resource Server | De Resource Server (RS) zorgt ervoor dat de gegevens uit het bronsysteem in het juiste GraphQL format worden aangeboden. Eventueel wordt gebruik gemaakt van een resolver die een intern formaat (bv Restful) in GraphQL omzet.Capabilities: GraphQL, AAA Proxy, Subscriptions, OpenAPI, Activity log |  |
| Wallet | De applicatiecomponent die zorgt voor de opslag en het beheer van attesten heet wallet. Deze component staat zowel aan de zijde van de bronhouder als van de afnemer, omdat de bronhouder in een andere uitwisseling de rol van afnemer kan hebben. De component is overigens nu nog niet in gebruik omdat er in eerste instantie gebruik gemaakt wordt van het VECOZO certificaat in combinatie met de opslag van de Attesten bij VECOZO. Capabilities: Wallet, Verifiable Credentials, OpenAPI, Activity log |  |
| Autorisatie Server (verstrekken toegangsbewijs) | De Autorisatie Server (AS) wordt ingezet voor het controleren van credentials en het uitdelen toegangsbewijzen (access tokens). De eerste stap van de autorisatie omvat het verstrekken van het toegangsbewijs. Voorafgaand aan een binnenkomend (gegevens)verzoek vraagt de afnemer een toegangsbewijs. Hij overlegt daarbij het VECOZO certificaat. Na validatie van het VECOZO-certificaat kunnen met behulp van het VECOZO-nummer de Attesten van de afnemer worden geraadpleegd. Deze worden gebruikt om vast te stellen of er een toegangsbewijs en een scope kan worden verstrekt. Later zal het in het kader van het realiseren van interoperabiliteit met NUTS en met het aansluiten op de generieke functies mogelijk worden dat het attest in de vorm van een verifiable credential wordt overlegd. |  |
| Autorisatie Server (verstrekken gegevens) | De tweede stap van de autorisatie vindt plaats als de gegevens worden opgevraagd. Nadat de afnemer een toegangsbewijs (access token) heeft verkregen in stap één, kan hij binnen de geldigheid hiervan gegevens opvragen. De autorisatieserver heeft hierbij de taak het toegangsbewijs te valideren. Vervolgens draagt de autorisatieserver er zorg voor dat de gevraagde gegevens passen binnen de scope die voor de afnemer geldt. Tenslotte controleert de autorisatieserver of de afnemer toegang kan krijgen tot de clientgegevens die hij vraagt. Capabilities: OAuth2, OPA (PEP, PRP,PDP, PIP), OpenAPI, Activity log |  |
| Trust agent | Deze applicatiecomponent geeft toegang tot het cryptografisch materiaal en zorgt daarmee voor het valideren van certificaten en later van de attesten.Capabilities: Key store, JOSE, Decentralized Identifiers, Verifiable Credentials, OpenAPI, Activity log |  |
| Web services van Register | De component die ervoor zorgt dat de diensten van de bronhouder benaderbaar zijn op het endpoint van de afnemer.Capabilities: mTLS, OAuth client, OpenAPI, Activity log |  |
| Afnemer | Web services van Afnemer | De component die ervoor zorgt dat de diensten van de afnemer benaderbaar zijnCapabilities: mTLS, OAuth client, OpenAPI, Activity log |
| Trust agent | Deze applicatiecomponent geeft toegang tot het cryptografisch materiaal en zorgt daarmee voor het valideren van certificaten en later van de attesten.Capabilities: Key store, JOSE, Decentralized Identifiers, Verifiable Credentials, OpenAPI, Activity log |  |
| Autorisatie Server | De Autorisatie Server (AS) wordt ingezet voor het controleren van credentials en het uitdelen toegangsbewijzen (access tokens).  Zowel aan de zijde van de bronhouder als van de afnemer zorgt deze component voor het autoriseren van  binnenkomende (gegevens)verzoeken. Capabilities: OAuth2, OPA (PEP, PRP,PDP, PIP), OpenAPI, Activity log |  |
| Wallet | De applicatiecomponent die zorgt voor de opslag en het beheer van attestenCapabilities: Wallet, Verifiable Credentials, OpenAPI, Activity log |  |
| Resource Server | De Resource Server (RS) zorgt aan de zijde van de afnemer ervoor dat opgehaalde gegevens in een bepaald gestandaardiseerd formaat (bijv. GraphQL) kunnen worden opgeslagen in het doelsysteemCapabilities: GraphQL, AAA Proxy, Subscriptions, OpenAPI, Activity log |  |
| Doelsysteem | Het backofficesysteem van de afnemerCapabilities: mTLS, OpenAPI, Activity log |  |
Hieronder worden de generieke functies toegelicht.
| **Systeemrol** | **Generieke functie** | **Toelichting** |
|---|---|---|
| Gegevensgids | Lokalisatievoorziening | Generieke functie waarin voor specifieke gegevens (bijv. het bsn van een cliënt) kan worden opgezocht welke deelnemers bronhouder zijn. Deze voorziening is nog niet in gebruik in deze fase van de implementatie van het iWlz- netwerkmodel.Capabilities: OpenAPI, Activity log |
| Adresboek | Generieke functie waarin de technische adressen van [Diensten](/wiki/spaces/IWLZAS/pages/23071007/Diensten) van deelnemers kunnen worden opgezocht.  Voor deze component is een tijdelijk voorziening ingericht.Capabilities: OpenAPI, Activity log |  |
| Vertrouwens-leverancier | Vertrouwens-leverancier | Generieke functie die, door het uitdelen en beheren van digitale sleutelparen, ervoor zorgt dat iedere deelnemer beschikt over een digitale identiteitCapabilities: PKI, Decentralised Identifiers, OpenAPI, Activity log |
In de implementatiestappen Indicatieregister en Bemiddelingsregister wordt een aantal applicatiecomponenten ingevuld door dezelfde dienstverlener, VECOZO. VECOZO heeft daartoe nID ingericht. nID handelt zowel aan de kant van de afnemer als aan de kant van de bronhouder identificatie, authenticatie en autorisatie af. Dit is in het overzicht van de applicatiecomponenten hieronder weergegeven.
Voor de realisatie van het Zorgleveringsregister wordt gewerkt aan interoperabiliteit tussen NUTS en nID.
![Overzicht applicatiecomponenten en nID-inrichting.PNG](https://wlz.atlassian.net/wiki/download/thumbnails/23070881/Overzicht%20applicatiecomponenten%20en%20nID-inrichting.PNG?version=1&modificationDate=1765899847692&cacheVersion=1&api=v2&width=735&height=467)# 4. Technische specificaties (RFC’s)
Om tot veilige en betrouwbare gegevensuitwisseling te komen is het belangrijk dat er eenduidigheid bestaat over de technische werking van de verschillende applicatiecomponenten. De technische specificaties waaraan de verschillende applicatiecomponenten dienen te voldoen, zijn beschreven in RFC’s. Vanuit het afsprakenstelsel iWlz-netwerkmodel wordt waar relevant naar specifieke RFC’s verwezen. Het artikel [RFC's iWlz-netwerkmodel](https://github.com/iStandaarden/iWlz-RequestForComment/tree/main/RFC) bevat een overzicht van de RFC’s.
# 5. iWlz-datastation en hun leveranciers
De verzameling applicatiecomponenten die deelnemers aan het iWlz-netwerkmodel nodig hebben, wordt het “iWlz-datastation“ genoemd. Het gaat om de volgende componenten: web services, resource server, wallet, autorisatie server, (toegang tot de) trust agent.  Iedere deelnemer aan het iWlz-netwerkmodel beschikt over een datastation dat werkt conform het Afsprakenstelsel van het iWLz-netwerkmodel. Dit kan een datastation zijn specifiek voor deelname aan het iWlz-netwerkmodel of een generieke voorziening die het de deelnemer mogelijk maakt om in meerdere afsprakenstelsels deel te nemen.  Ook kan de deelnemer er voor kiezen zijn datastation door zijn softwareleverancier te laten leveren.  Deelnemers kunnen voor de invulling van het iWlz-datastation diensten afnemen van een of meerdere dienstverleners (in lijn met [randvoorwaarde R01](/wiki/spaces/IWLZAS/pages/23069964/Randvoorwaarden#R01-De-referentiearchitectuur-voor-een-duurzaam-informatiestelsel-voor-de-zorg-(DIZRA)) en [ontwerpkeuze O04](/wiki/spaces/IWLZAS/pages/691273731/Ontwerpkeuzes#O04-Gelijk-speelveld-voor-alle-leveranciers)).
De deelnemers aan het iWlz-netwerkmodel wisselen via hun iWlz-datastation gegevens met elkaar uit. De iWlz-datastations communiceren op een veilige en betrouwbare manier met elkaar via het internet. In onderstaand figuur wordt dit principe weergegeven. Iedere deelnemer aan het iWlz-netwerkmodel heeft een netwerkpunt, dit netwerkpunt bestaat uit het bron- en/of doelsysteem (BS) en een data station (DS).
![Samenwerking tussen iWlz-datastations.PNG](https://wlz.atlassian.net/wiki/download/thumbnails/23070881/Samenwerking%20tussen%20iWlz-datastations.PNG?version=1&modificationDate=1765899847709&cacheVersion=1&api=v2&width=769&height=540)Een dienst voor de invulling van een datastation wordt ook wel DaaS (Datastation-as-a-Service) genoemd. Een dienstverlener die een iWlz-datastation levert wordt ook wel een DaaS-leverancier genoemd. De koppeling tussen het iWlz-datastation en het bron- of doelsysteem van de deelnemer wordt niet gestandaardiseerd in het afsprakenstelsel van het iWlz-netwerkmodel. Deze koppeling kan onderling tussen de deelnemer en de dienstverlener worden afgestemd.
![Verschillende dienstverleners voor iWlz-datastations.PNG](https://wlz.atlassian.net/wiki/download/thumbnails/23070881/Verschillende%20dienstverleners%20voor%20iWlz-datastations.PNG?version=1&modificationDate=1765899847725&cacheVersion=1&api=v2&width=780&height=205)De implementatiestappen Indicatieregister en en Bemiddelingsregister voeren een beperkt aantal iWlz-datastations in. Het zijn de datastations van het CIZ en die van de zorgkantoren. Zij hebben er voor gekozen hun datastations te laten realiseren door VECOZO.  In deze fase is VECOZO daarmee de enige dienstverlener voor iWlz-datastations. De applicatiecomponent Resource Server wordt door verschillende deelnemers zelf geleverd. De andere applicatiecomponenten van het iWlz-datastation worden in deze implementatiestappen door VECOZO ingevuld via nID.
Als de zorgaanbieders of het CAK gaan deelnemen aan het netwerk, dan zullen zij in eerste instantie een beperkt deel van de functionaliteit van het datastation nodig hebben, namelijk het deel dat nodig is om als afnemer de bronnen CIZ en Zorgkantoor te raadplegen.  Wanneer later het Zorgleveringsregister gerealiseerd wordt, hebben ook de Zorgaanbieders de volledige functionaliteit van het datastation nodig.  De zorgaanbieders en het CAK maken hun eigen keuzes in de invulling van het datastation. De verwachte situatie, wanneer dit zo ver zal zijn, is weergegeven in de onderstaande figuur. Daarbij is de veronderstelling gemaakt dat een deel van de zorgaanbieders via NUTS en hun ECD leverancier aansluit.
![Verwachte situatie met dienstverleners.PNG](https://wlz.atlassian.net/wiki/download/thumbnails/23070881/Verwachte%20situatie%20met%20dienstverleners.PNG?version=1&modificationDate=1765899847742&cacheVersion=1&api=v2&width=780&height=225)
***


## Bron

- Canoniek: <https://wlz.atlassian.net/wiki/spaces/IWLZAS/pages/23070881/Applicatiecomponenten>
- Titel: **Applicatiecomponenten**
- Confluence versie 5 (2025-12-17)
- Opgehaald: 2026-10-07
