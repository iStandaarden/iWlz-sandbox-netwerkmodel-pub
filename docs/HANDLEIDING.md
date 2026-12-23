# Handleiding iWlz-sandbox

Deze sandbox bootst het iWlz-netwerkmodel na op je eigen computer: de drie registers (Indicatieregister, Bemiddelingsregister, Leveringsregister), de gedeelde voorzieningen (adresboek, autorisatieserver, PEP/PDP), een zorgaanbieder-portaal en het developer-portaal, waarin je ook zelf het CIZ of een zorgkantoor speelt. Alles is fictief: geen echte cliënten, geen verbinding met het echte netwerk.

Nieuw hier? De [walkthrough](WALKTHROUGH.md) neemt je in een uur door de sandbox aan de hand van één casus.

Je kunt de sandbox op twee manieren gebruiken:

- **Kijken hoe het netwerk werkt**: casussen bekijken, queries uitvoeren en het verkeer door de keten volgen. Hiervoor heb je geen eigen software nodig.
- **Je eigen software testen**: je software neemt de rol van een zorgaanbieder over, ontvangt notificaties en raadpleegt de registers zoals in het echte netwerk.

## 1. Opstarten

Je hebt Docker Desktop (of Docker Engine met Compose v2) en Git nodig. Hoe je die per besturingssysteem installeert, staat in [Installatie](INSTALL.md).

```bash
git clone https://github.com/iStandaarden/iWlz-sandbox-netwerkmodel-pub.git
cd iWlz-sandbox-netwerkmodel-pub
docker compose up -d
```

De eerste keer duurt dit 5 tot 10 minuten. Controleer daarna met `docker compose ps` dat alle containers *healthy* zijn (OPA toont alleen *Up*; dat is normaal).

Open daarna het developer-portaal: **http://localhost:3010**.

| Wat | Adres |
|---|---|
| Developer-portaal (begin hier) | http://localhost:3010 |
| Zorgaanbieder-portaal | http://localhost:3002 |
| PEP (ingang van de registers) | http://localhost:4004 |

Stoppen:

```bash
docker compose stop     # pauzeren; snel weer starten met: docker compose start
docker compose down     # containers weg, data blijft bewaard
docker compose down -v  # containers en databases weg
```

## 2. Testdata laden

Een nieuwe sandbox start met lege registers. Laad eerst de testdata:

1. Open het developer-portaal op *Aan de slag*.
2. Klik in het blok **Testdata in de registers** op **Testdata laden**.
3. De tellingen per register worden bijgewerkt (bijvoorbeeld *Indicatieregister: 24 cliënten, 24 indicaties*).

Je krijgt twee sets fictieve cliënten:

- **De casuïstiek**: 18 cliënten in 30 casussen, zoals directe opname, overbrugging met MPT, extra budget, afstel en deeltijdverblijf. Dit is de set waarmee je in het developer-portaal werkt.
- **Zeven basiscliënten** (zoals Mevrouw De Vries) die ook in het zorgaanbieder-portaal staan.

Opnieuw laden zet alles terug in de beginstand. **Testdata leegmaken** verwijdert alleen deze testcliënten. Zonder browser kan het ook met `scripts/seed-testdata.sh` (en `--reset` om leeg te maken). Meer over de cliënten: [Testdata](../seed/README.md).

Let op: de testdata gaat rechtstreeks in de databases. Er worden bij het laden geen notificaties verstuurd.

## 3. De drie stappen in het developer-portaal

Het startscherm *Aan de slag* toont drie stappen met je voortgang. Je mag in elke volgorde werken; zonder eigen software begin je bij stap 2.

### Stap 1 · Software aansluiten

Alleen nodig als je je eigen software wilt testen (stap 3). Aansluiten heeft twee kanten:

- **De sandbox moet jou kunnen bereiken.** Kies één of meer test-AGB's (fictieve zorgaanbieders uit de casuïstiek, zoals 09090001 Dennenrust) en vul de adressen van je software in: het adres waarop je notificaties ontvangt en, als je al een eigen Leveringsregister hebt, het adres daarvan. Klik op **Registreer**. De sandbox zet deze adressen in het test-adresboek.
- **Jouw software moet de sandbox kunnen bereiken.** In blok 2 staan de adressen van de sandbox (autorisatieserver, PEP, registers) en kun je het test-adresboek downloaden. Je stuurt je queries naar de PEP; als `audience` in het token gebruik je het adres van het register zelf (Indicatieregister `http://localhost:4001/graphql`, Bemiddelingsregister `http://localhost:3003/graphql`, Leveringsregister `http://localhost:3006/graphql`). Zo staat het ook in het test-adresboek.

Draait je software op dezelfde computer, gebruik dan gewoon `localhost`-adressen; de sandbox vertaalt die zelf.

Een klein voorbeeld van software die dit doet (notificaties ontvangen, token aanvragen, raadplegen via de PEP) staat in [Voorbeeld-leverancier](../voorbeelden/leverancier/README.md).

Gebruik het AGB van de zorgaanbieder uit de casus die je speelt (bijvoorbeeld 09090001 voor casus 01A). De registers tonen de gegevens van een casus alleen aan dat AGB; met een ander AGB weigert de sandbox de test met een melding welk AGB je nodig hebt.

Twee schakelaars bovenaan maken het oefenen makkelijker:

- **Leveringsregister uit/aan**: heb je nog geen eigen Leveringsregister, zet het dan uit. De stappen die je Leveringsregister nodig hebben, worden dan overgeslagen.
- **Via PEP / Direct**: kun je nog geen token aanvragen, kies dan *Direct*. Dan test je zonder token, tegen de voorbeelddata van het portaal (een echt register is zonder PEP niet bereikbaar). In het echte netwerk loopt alles via de PEP met een token, dus zet dit terug zodra het kan.

### Stap 2 · Verkennen

- **Casuïstiek & testdata**: alle casussen met hun verhaal, de betrokken partijen en de gegevens in elk register.
- **GraphQL Playground**: kies een casus en een vraag; de sandbox vult de query volgens de [iStandaarden-specificatie](../README.md#gebaseerd-op) en de variabelen in. Klik op **Uitvoeren**. Met *Via PEP* loopt de query door de echte keten (token, PEP, autorisatieregels) naar het echte register; de sandbox regelt het token zelf. Laad daarvoor eerst de testdata (hoofdstuk 2); anders krijg je 0 resultaten. Met *Direct* gaat de query zonder token en PEP naar de voorbeelddata van het developer-portaal zelf. Onder **Toon request** staan het adres, de headers en een `curl`-commando om de query zelf na te doen.

### Stap 3 · Zelf testen

- **Ketentest-reis**: speel een hele casus af als één cliënt-reis, met de notificaties en raadplegingen die daarbij horen. Laad eerst de testdata (hoofdstuk 2); zonder testdata start de reis niet. Kies een reis en klik op **Start ketentest**. Jouw software speelt de zorgaanbieder uit de casus; de sandbox gebruikt het AGB van die zorgaanbieder om de notificaties af te leveren. Registreer dat AGB daarom eerst in stap 1. Zonder registratie start de reis niet. Afgeronde reizen staan onder *Eerdere reizen*.
- **Bronhouder spelen**: speel zelf het zorgkantoor of het CIZ. Kies een casus en een wijziging: als zorgkantoor een toewijzing toevoegen, wijzigen, beëindigen of verwijderen, of een regiehouder vastleggen; als CIZ een nieuw indicatiebesluit vastleggen (bijvoorbeeld een herindicatie) of een indicatie laten vervallen. Bij een nieuw besluit kun je de eerdere besluiten meteen laten vervallen, per de dag vóór de ingangsdatum van het nieuwe besluit (IRI0009). Na een nieuw besluit kies je bij *Indicatie* op welk besluit je werkt; als zorgkantoor maak je dan eerst de bemiddeling aan en wijs je daarna toe. Zo speel je de hele keten: CIZ geeft een besluit, het zorgkantoor wijst toe, de zorgaanbieder krijgt de notificatie. Het register legt de wijziging vast en stuurt zelf de notificaties, net als in het echte netwerk. Heb je het AGB van de zorgaanbieder in stap 1 geregistreerd, dan ontvangt jouw software die notificaties en kun je daarna zelf raadplegen. Laad eerst de testdata (hoofdstuk 2).
- **Losse situatie testen**: test één situatie uit een casus. Links staat de voorbeeldrun (hoe het hoort), rechts wat jouw software deed. De voorbeeldrun werkt ook zonder aangesloten software. Met *Via PEP* raadpleegt de voorbeeldrun de echte registers (laad dus eerst de testdata); met *Direct* de voorbeelddata van het portaal.

## 4. Hulpmiddelen

- **Token voor eigen queries**: kies een rol (CIZ, zorgkantoor of zorgaanbieder) en een actie en kopieer een geldig token. Daarmee kun je de registers zelf aanroepen via de PEP, bijvoorbeeld:

  ```bash
  curl -H "Authorization: Bearer <token>" -H 'content-type: application/json' \
       -d '{"query":"..."}' http://localhost:4004/br/graphql
  ```

  De PEP-paden zijn `/ir/graphql`, `/br/graphql` en `/lr/graphql`.

- **Live Inspector**: volgt een verzoek door de keten (aanroeper, PEP, PDP, OPA, register) op een kaart. Open hem in een apart venster of tabblad, want hij volgt alleen zolang de pagina openstaat. Zet **Live** aan, voer in het andere venster een query uit (bijvoorbeeld in de Playground) en kies daarna de trace. Met *Replay* speel je hem stap voor stap af.

## 5. De bronhouders

Elk register heeft één bronhouder: het CIZ voor het Indicatieregister, het zorgkantoor voor het Bemiddelingsregister en de zorgaanbieder voor het Leveringsregister.

- **CIZ en zorgkantoor**: die speel je op de pagina *Bronhouder spelen* in het developer-portaal (stap 3).
- **Zorgaanbieder-portaal** (http://localhost:3002): leveringen en verzoeken, als voorbeeld van een zorgaanbieder.

Een wijziging bij een bronhouder leidt tot notificaties naar de andere partijen. Volg dat in de Live Inspector.

## 6. Goed om te weten

- **Wat de sandbox wel en niet nabootst.** De koppelvlakken (GraphQL-queries, notificaties, tokens, autorisatieregels) volgen de iStandaarden-specificaties. Welke versies dat zijn, staat onder [Gebaseerd op](../README.md#gebaseerd-op). Certificaten (mTLS) zijn optioneel ([Installatie](INSTALL.md#mtls-testen-optioneel)); echte PKIoverheid-certificaten en het echte adresboek zijn er niet.
- **Casuïstiek in het portaal en in de registers.** De casuïstiek staat op twee plekken: in de echte registers (na *Testdata laden*) en als voorbeelddata in het developer-portaal zelf. De Playground (*Via PEP*), de voorbeeldruns van de ketentest-reis en de losse situaties, en je eigen queries met een token gebruiken de echte registers. *Direct* gebruikt de voorbeelddata van het portaal. Het test-adresboek dat je downloadt in stap 1 wijst met *Via PEP* naar de echte registers en met *Direct* naar de voorbeelddata. De antwoorden zijn op enkele punten anders: het echte register past alle filters uit de query toe (ook die op geneste gegevens, en het filter op een lege einddatum: een beëindigde toewijzing komt dan niet terug), geeft lijsten soms in een andere volgorde terug en kent per zorgaanbieder een eigen cliënt-ID in het Leveringsregister.
- **Je voortgang** (aangesloten AGB's, gespeelde reizen) blijft bewaard, ook na `docker compose down -v`: dat wist alleen de databases. Je aangesloten AGB's staan in `services/developer-portaal/data/`; verwijder ze via *Software aansluiten* → *Overzicht van je koppelingen*. Zolang een AGB geregistreerd is, gaan de notificaties ervoor naar jouw software. Gespeelde reizen bewaart je browser.
- **Problemen?** Zie [Troubleshooting](TROUBLESHOOTING.md). Een veelvoorkomende oorzaak is een poort die al bezet is; alle poorten zijn aan te passen via `.env` (zie [Installatie](INSTALL.md)).
