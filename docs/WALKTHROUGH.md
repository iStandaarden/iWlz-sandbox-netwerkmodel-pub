# Walkthrough: in een uur door de iWlz-sandbox

Deze walkthrough neemt je mee door de sandbox aan de hand van één casus. Je start de omgeving, bekijkt de gegevens, volgt een raadpleging door de keten, ziet hoe de autorisatieregels een verkeerde partij weigeren en zet zelf de keten in beweging: van zorgkantoor naar zorgaanbieder naar Leveringsregister. Aan het eind weet je waar alles zit en hoe je je eigen software aansluit.

Voor wie: iedereen die de sandbox voor het eerst gebruikt, en voor wie de sandbox aan anderen laat zien. Je hebt geen eigen software nodig. Reken op een uur; elk deel staat los, dus je kunt ook stoppen na deel 4.

De [handleiding](HANDLEIDING.md) beschrijft elk onderdeel van de sandbox; deze walkthrough laat zien hoe ze samen werken.

## De casus

De hele walkthrough gebruikt **casus 01A** uit de casuïstiek: een cliënt met een Wlz-indicatie die direct wordt opgenomen.

| Wat | Waarde |
|---|---|
| Cliënt | BSN 999922010 (fictief) |
| Wlz-indicatie | `22222222-2222-2222-2222-001000000001` |
| Bemiddeling | `55555555-5555-5555-5555-001000000001` |
| Verantwoordelijk zorgkantoor | 5508 (Nijmegen) |
| Zorgaanbieder | 09090001 (Dennenrust) |
| Een zorgkantoor dat er níet bij betrokken is | 5515 (Amsterdam) |

## Deel 1 · Opstarten (10 minuten, de eerste keer langer)

```bash
git clone https://github.com/iStandaarden/iWlz-sandbox-netwerkmodel-pub.git
cd iWlz-sandbox-netwerkmodel-pub
docker compose up -d
docker compose ps
```

Wacht tot alle containers *healthy* zijn (OPA toont alleen *Up*; dat is normaal). De eerste keer bouwen duurt 5 tot 10 minuten. Lukt het niet, kijk dan in [TROUBLESHOOTING.md](TROUBLESHOOTING.md); meestal is een poort al bezet.

Open het developer-portaal: **http://localhost:3010**. Je komt op *Aan de slag*.

**Wat draait er nu?** Drie registers (Indicatieregister, Bemiddelingsregister, Leveringsregister), de gedeelde voorzieningen (adresboek, autorisatieserver, PEP en PDP met OPA), een zorgaanbieder-portaal en het developer-portaal. Alles op je eigen computer, zonder verbinding met het echte netwerk.

## Deel 2 · Testdata laden (2 minuten)

De registers zijn nog leeg. Klik op *Aan de slag*, in het blok **Testdata in de registers**, op **Testdata laden**. De tellingen per register lopen op.

Je hebt nu twee sets fictieve cliënten:

- **De casuïstiek**: 18 cliënten in 30 casussen (directe opname, overbrugging, afstel, deeltijdverblijf, …). Casus 01A hoort hierbij.
- **De basisset**: 7 cliënten, die ook in het zorgaanbieder-portaal staan. Cliënt 7 laat bijvoorbeeld zien wat er gebeurt als de zorgaanbieder een contract heeft met een zorgkantoor in een andere regio.

Opnieuw laden zet altijd alles terug in de beginstand. Dat heb je aan het eind van deel 5 nodig.

## Deel 3 · Kijken: de gegevens van casus 01A (5 minuten)

1. Open **Casuïstiek & testdata** en kies casus **01A**. Je ziet het verhaal van de casus, de betrokken partijen en wat er in elk register staat.
2. Open de **GraphQL Playground**. Kies casus 01A en een vraag. De sandbox vult de query in zoals de iStandaarden-specificatie hem voorschrijft, met de variabelen van de casus.
3. Kies **Via PEP** en klik op **Uitvoeren**.

**Wat gebeurt er?** De sandbox haalt een token op bij de autorisatieserver, stuurt de query met dat token naar de PEP, de PEP vraagt de PDP of het mag, en pas dan gaat de query naar het register. Onder **Toon request** zie je het adres, de headers en een `curl`-commando om hetzelfde zelf te doen.

*Direct* slaat dat allemaal over en vraagt de voorbeelddata van het developer-portaal zelf. Handig zolang je software nog geen token kan aanvragen; in het echte netwerk loopt alles via de PEP.

## Deel 4 · Volgen en weigeren: de autorisatie in actie (10 minuten)

### Een raadpleging volgen

1. Open in een nieuw venster of tabblad nog een developer-portaal: **http://localhost:3010** en ga naar de **Live Inspector** onder Hulpmiddelen. 
2. Zet **Live** aan (het vierkantje knippert).
3. Ga nu terug naar het vorige venster en voer in de Playground dezelfde query nog eens uit (*Via PEP*).
4. Ga nu weer naar de Live Inspector in het andere venster en kies **Replay** en selecteer de trace uit de dropdown en speel de flow stap voor stap af. Je ziet dan de route: aanroeper → adresboek → Auth-server → PEP → PDP → OPA → register. 

    Bij elke stap zie je wat er wordt doorgegeven. Bij de PDP zie je per opgevraagd veld welke autorisatieregels (bijvoorbeeld IRA0002) zijn beoordeeld en met welke uitkomst.

    (N.b. niet zichtbaar zijn de lookups vanuit OPA voor adres, auth en PEP)

### Zelf raadplegen, als twee verschillende zorgkantoren

Hier doe je zelf wat jouw software straks doet: een token ophalen en daarmee een register raadplegen. Het token haal je op in het developer-portaal, de raadpleging doe je met `curl` in een terminal. Op macOS en Linux is dat de gewone terminal, op Windows de WSL2-terminal (Ubuntu) waarin je de sandbox hebt gestart. Je hebt dus het venster met het developer-portaal en een terminal naast elkaar nodig.

1. Ga terug naar het venster waar je bent begonnen en open onder Hulpmiddelen **Token voor eigen queries**. Kies bij *Wie ben je?* **Zorgkantoor, UZOVI 5508 (Nijmegen)** en bij *Wat wil je doen?* **IR raadplegen (naar CIZ)**. Klik op **Haal token op** en kopieer het token.
2. Ga naar de terminal. Zet het token in een variabele: plak het tussen de enkele aanhalingstekens en druk op Enter.

   ```bash
   TOKEN='<plak hier het token>'
   ```

3. Raadpleeg de indicatie van casus 01A. Kopieer het hele blok in één keer naar de terminal en druk op Enter:

   ```bash
   curl -s -w '\nHTTP-status: %{http_code}\n' \
     -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
     -d '{"query":"{ wlzIndicatie(where: { wlzindicatieID: { eq: \"22222222-2222-2222-2222-001000000001\" } }) { wlzindicatieID bsn } }"}' \
     http://localhost:4004/ir/graphql
   ```

   Je krijgt de indicatie terug met `HTTP-status: 200`: 5508 is betrokken bij deze cliënt.

   Krijg je `HTTP-status: 401`? Dan is het token verlopen (het is een uur geldig) of niet goed geplakt. Haal een nieuw token op en herhaal stap 2.
4. Ga terug naar **Token voor eigen queries** in het developer-portaal en haal een nieuw token op als **Zorgkantoor, UZOVI 5515 (Amsterdam)**, weer met *IR raadplegen (naar CIZ)*. Zet het in de terminal opnieuw in `TOKEN` (stap 2) en voer het `curl`-blok uit stap 3 nog een keer uit. Nu krijg je `HTTP-status: 403` met `Policy: Access Denied` en de velden die geweigerd zijn.

    **Waarom?** Een zorgkantoor mag een indicatie alleen zien als het erbij betrokken is: als initieel verantwoordelijk zorgkantoor (IRA0001), als uitvoerend zorgkantoor van een toewijzing (IRA0002) of na een overdracht (IRA0004). Voor IRA0002 kijkt de PDP in het Bemiddelingsregister of er een toewijzing is met dit zorgkantoor als uitvoerend zorgkantoor (een PIP-check). Voor 5508 is die er, voor 5515 niet. In de Live Inspector staat die extra raadpleging van het Bemiddelingsregister in de trace, met een paarse *PIP*-badge.

De autorisatieregels staan in `opa/policies/rules/` (één bestand per regel) en zijn ontleend aan `iwlz-specs/<register>/regels/autorisatieregel/`.

## Deel 5 · De keten in beweging: van toewijzing tot levering (15 minuten)

Nu speel je zelf het zorgkantoor en zie je wat er daarna vanzelf gebeurt.

1. Open **Bronhouder spelen** en kies casus **01A**. Je speelt nu zorgkantoor 5508.
2. Kies bij *Wat doe je?* **Nieuwe toewijzing aan een zorgaanbieder**. Vul bij **AGB zorgaanbieder** `12345678` in, kies een leveringsvorm (bijvoorbeeld *Verblijf*), een ingangsdatum en klik op **Wijziging doorvoeren**.
3. Het Bemiddelingsregister legt de toewijzing vast en stuurt de notificaties: naar zorgaanbieder 12345678 (afzender: het zorgkantoor, UZOVI 5508). 
   Je ziet het resultaat daarvan onder *In de registers*: de nieuwe toewijzing staat in de tabel *Toewijzingen*, met in de laatste kolom haar `bemiddelingspecificatieID`. Dat ID heb je in stap 5 nodig.
   
   In de Live Inspector zie je de notificatie-flow: adresboek → token → PEP → ontvanger. (Zet daarvoor wel eerst de Live Inspector op Live). 
4. Open in een nieuw venster het **zorgaanbieder-portaal**: **http://localhost:3002** en kies AGB **12345678**.
   - Onder **Notificaties → Ontvangen** staat de notificatie over de nieuwe toewijzing.
   - Het portaal heeft daarop zelf het dossier opgehaald (toewijzing uit het Bemiddelingsregister, indicatie uit het Indicatieregister, via de PEP) en bij **Cliënten** de cliënt van casus 01A aangemaakt, met een levering. Die levering is naar het Leveringsregister gesynchroniseerd.
     - Klik op "Hendrik Visser". 
     - Het cliëntdossier van "Hendrik Visser" opent. Je ziet de toewijzing en de levering die daarbij hoort. Die levering is nog leeg: wanneer de zorg echt begint, bepaalt de zorgaanbieder zelf. Een levering kan beginnen met een leveringperiode, een uitstelperiode of een afstel (LRB0005).
     - Registreer de start van de zorg: klik bij de levering op **+ Leveringperiode**, laat de ingangsdatum op vandaag staan en klik op **Opslaan**. Het portaal slaat de periode eerst lokaal op en synchroniseert haar binnen ongeveer 10 seconden naar het Leveringsregister.
5. Het zorgkantoor kan die levering nu raadplegen. Dat doe je net als in deel 4: token ophalen in het developer-portaal, raadplegen met `curl` in de terminal.
   1. Ga terug naar **Bronhouder spelen** en kopieer onder *In de registers* het `bemiddelingspecificatieID` van de nieuwe toewijzing (de rij met zorgaanbieder 12345678, laatste kolom).
   2. Open onder Hulpmiddelen **Token voor eigen queries**. Kies **Zorgkantoor, UZOVI 5508 (Nijmegen)** en **LR raadplegen**. De sandbox heeft één Leveringsregister, dus de zorgaanbieder die in die keuze staat maakt niet uit. Klik op **Haal token op** en kopieer het token.
   3. Zet in de terminal het token en het ID in een variabele, elk tussen de enkele aanhalingstekens:

      ```bash
      TOKEN='<plak hier het token>'
      SPEC_ID='<plak hier het bemiddelingspecificatieID>'
      ```

   4. Vraag de levering op. Kopieer het hele blok in één keer naar de terminal en druk op Enter:

      ```bash
      curl -s -w '\nHTTP-status: %{http_code}\n' \
        -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
        -d '{"query":"{ levering(where: { bemiddelingspecificatieID: { eq: \"'"$SPEC_ID"'\" } }) { leveringID leveringperiodes { ingangsdatum } } }"}' \
        http://localhost:4004/lr/graphql
      ```

      Je krijgt de levering terug die het zorgaanbieder-portaal in stap 4 heeft vastgelegd, met `HTTP-status: 200`, en onder `leveringperiodes` de ingangsdatum die je daar hebt geregistreerd. Is `leveringperiodes` leeg, dan heb je in stap 4 nog geen leveringperiode geregistreerd, of is die nog niet gesynchroniseerd. Wacht dan even en voer het blok nog eens uit.

**Wat heb je gezien?** De hele keten: het zorgkantoor wijst toe (bronhouder van het Bemiddelingsregister), het register notificeert de zorgaanbieder, de zorgaanbieder raadpleegt via de PEP en legt de levering vast (bronhouder van het Leveringsregister), en het zorgkantoor raadpleegt de levering. Net als in het echte netwerk komen notificaties uit het register, niet uit het portaal.

Als CIZ kun je op dezelfde pagina een nieuw indicatiebesluit vastleggen (bijvoorbeeld een herindicatie). Het zorgkantoor maakt daar dan eerst een bemiddeling voor aan en wijst daarna toe.

**Terug naar de beginstand:** *Aan de slag* → **Testdata laden**.

## Deel 6 · Je eigen software aansluiten (verder op eigen tempo)

Zorg dat je een schone start toestand hebt, ga terug naar de beginstand via: *Aan de slag* → **Testdata laden**.

Tot nu toe speelde de sandbox alle partijen zelf. In dit deel sluit je software aan die notificaties ontvangt en daarna de registers raadpleegt, zoals de software van een zorgaanbieder dat doet. Heb je nog geen eigen software, gebruik dan de voorbeeld-leverancier die bij de sandbox zit: een klein script ([voorbeelden/leverancier](../voorbeelden/leverancier/README.md)) dat precies dat doet. Je hebt er alleen Node.js 18 of nieuwer voor nodig.

1. **Registreer je software.** Open op *Aan de slag* stap 1, **Software aansluiten**. Vul in blok 1 (*Registreer jouw software-adressen*) in:
   - **AGB:** `09090001`, de zorgaanbieder van casus 01A;
   - **Notificatie-adres:** `http://localhost:9876/notificatie`, het adres waarop de voorbeeld-leverancier luistert.

   Laat *Via PEP* aan en klik op **Registreer**. De sandbox zet je adres in het test-adresboek. Dat je `localhost` invult mag: in het adresboek dat de registers in Docker zelf gebruiken, maakt de sandbox er `host.docker.internal` van, zodat ze jouw machine kunnen bereiken. In het test-adresboek dat je hierna downloadt, blijft `localhost` staan zoals je het invulde.
2. **Download het test-adresboek.** Klik in blok 2 (*Adressen van de sandbox*) op **Download test-adresboek**. Je browser slaat het op als `iwlz_services.json`, meestal in je map Downloads. Daarin vindt je software de adressen van de PEP, het token-endpoint en de `audience` per register. Download het opnieuw als je je registratie wijzigt. Staat er al een `iwlz_services.json` in je Downloads, dan noemt de browser het nieuwe bestand bijvoorbeeld `iwlz_services (1).json`. Gebruik in stap 3 dan dat nieuwe bestand, met het pad tussen aanhalingstekens vanwege de spatie (`~/Downloads/"iwlz_services (1).json"`), of gooi het oude eerst weg en download opnieuw.

    Als je de JSON opent en je zoekt op "09090001_NOTIFICATIE_TST" zul je zien dat er voor de resource staat: `"resourceEndpointuri": "http://localhost:9876/notificatie"`

3. **Start de voorbeeld-leverancier.** Ga naar de terminal, naar de map van je clone (`iWlz-sandbox-netwerkmodel-pub`), en start het script met het AGB en het pad naar het adresboek:

   ```bash
   node voorbeelden/leverancier/sim-leverancier.js 09090001 ~/Downloads/iwlz_services.json
   ```

   Het script luistert nu op poort 9876. Laat de terminal open: hier verschijnt wat het script doet. Stoppen doe je met **Ctrl+C**, niet met Ctrl+Z: Ctrl+Z pauzeert het script alleen, en het blijft dan de poort bezet houden.

   Krijg je bij het starten `Error: listen EADDRINUSE: address already in use :::9876`? Dan draait er nog een eerder gestart script, bijvoorbeeld omdat je het met Ctrl+Z hebt gepauzeerd. Typ in die terminal `fg` en druk daarna op Ctrl+C. Weet je niet meer in welke terminal het draait, zoek het dan op en stop het:

   ```bash
   lsof -nP -iTCP:9876 -sTCP:LISTEN    # toont het proces en zijn PID
   kill -9 <PID>
   ```
4. **Zet de keten in beweging.** Open op *Aan de slag* stap 3, **Losse situatie testen**.
   - Kies bij **Casus** `01A` en bij **Situatie** *Nieuwe toewijzing*. Dat is dezelfde gebeurtenis als in deel 5: het zorgkantoor wijst de cliënt toe aan zorgaanbieder 09090001. De sandbox stuurt jouw software twee notificaties: één over de nieuwe toewijzing en één over de nieuwe regiehouder.
   - Open het tabblad **Test met mijn software**. Het gaat open zodra je in stap 1 een notificatie-adres hebt geregistreerd. (Situaties waarin jouw software zelf bronhouder is, vragen daarnaast een adres van je eigen Leveringsregister. Die kun je met de voorbeeld-leverancier niet testen.)
   - Klik op **Test opnieuw**. De sandbox stuurt de notificatie en wacht op de raadplegingen van jouw software. Daarna zie je per stap de voorbeeldrun (hoe het hoort) naast wat jouw software deed.
5. **Kijk in de terminal.** Je ziet de notificaties binnenkomen en daarna per query de HTTP-status: na de notificatie over de toewijzing QBR-0001-ZA, QBR-0003-ZA (of QBR-0002-ZA) en QIR-0002-ZA, na die over de regiehouder QBR-0009-ZAr. Bij elke query vraagt het script eerst een token aan bij de autorisatieserver, met als `audience` het adres van het register zelf, en raadpleegt het daarna via de PEP.

Een **Ketentest-reis** kan ook, maar de voorbeeld-leverancier heeft geen eigen Leveringsregister en verstuurt geen notificaties. Stappen waarin de zorgaanbieder bronhouder is, blijven daarom wachten tot je ze afbreekt.

**Klaar met testen?** Verwijder dan je registratie: open *Software aansluiten* en klik in *Overzicht van je koppelingen* bij AGB 09090001 op **Verwijderen**. Zolang de registratie bestaat, gaan notificaties voor 09090001 naar jouw software, ook als je de keten via *Bronhouder spelen* in beweging zet. Draait je software dan niet, dan komen die notificaties nergens aan, en de ketencontrole uit deel 7 faalt erop.

**Met je eigen software** doe je hetzelfde: registreer in stap 1 het adres waarop jouw software notificaties ontvangt, geef je software het gedownloade adresboek, en laat haar per register een token aanvragen en via de PEP raadplegen. Hoe de tokenaanvraag en de `audience` precies werken, staat in [HANDLEIDING.md, stap 1](HANDLEIDING.md#stap-1--software-aansluiten). Het script van de voorbeeld-leverancier is kort genoeg om als spiekbrief te gebruiken.

## Deel 7 · Voor wie de sandbox beheert of demonstreert: controleren dat alles werkt

Drie scripts controleren de sandbox tegen een draaiende stack met testdata. Ze draaien ook in de wekelijkse automatische controle van de sandbox.

```bash
scripts/seed-testdata.sh                                   # testdata laden (beginstand)
node services/developer-portaal/src/test-wizard/cli.js     # 18 scenario's: spec-queries per rol
node scripts/ketencontrole.js                              # de hele keten, zoals deel 5; zet de testdata daarna terug
node scripts/autorisatiecontrole.js                        # per autorisatieregel: betrokken partij krijgt gegevens, een andere niet
```

| Script | Wat het laat zien |
|---|---|
| test-wizard | De query-templates uit de specificatie werken per rol |
| ketencontrole | Herindicatie door CIZ, toewijzing door het zorgkantoor, notificaties, raadplegen via de PEP, alle soorten leveringsgegevens via het zorgaanbieder-portaal |
| autorisatiecontrole | Per regel (BRA, IRA, LRA): de betrokken partij krijgt gegevens; een niet-betrokken partij krijgt niets, ook niet met haar eigen code in de query of met andermans ID. Alleen lezen. Met `--filter BRA0001` voor één regel, `-v` voor de antwoorden |

Alle drie eindigen met een duidelijke regel (*alles geslaagd* of het aantal fouten) en exit-code 1 bij een fout.

> [!IMPORTANT]
> Heb je in deel 6 AGB 09090001 als eigen software geregistreerd? Dan stopt de ketencontrole meteen met een melding. Zolang die registratie bestaat, gaan notificaties voor 09090001 naar jouw software en niet naar de sandbox, en kan de ketencontrole ze niet zien. Verwijder de registratie (zie het eind van deel 6) en start de ketencontrole opnieuw.

## Wat de sandbox wel en niet is

- De koppelvlakken volgen de iStandaarden-specificaties: GraphQL-queries, notificaties, tokens en autorisatieregels. De specificaties staan lokaal in `iwlz-specs/`.
- Waar de specificatie iets niet vastlegt of niet te controleren is, maakt de sandbox een keuze en staat die bij de regel beschreven. Voorbeeld: een zorgkantoor dat na een dossieroverdracht verantwoordelijk wordt, krijgt met de gegevens uit de ZK31 alleen de `wlzIndicatieID` (QIR-0005-ZKn); zie `opa/policies/rules/ira0001.rego`.
- Er zijn geen echte certificaten, geen echt adresboek en geen echte cliënten.
