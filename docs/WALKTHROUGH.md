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

1. Open de **Live Inspector** en zet **Live** aan.
2. Voer in de Playground dezelfde query nog eens uit (*Via PEP*).
3. Kies in de Live Inspector de trace. Je ziet de route: aanroeper → PEP → PDP → OPA → register. Met **Replay** speel je hem stap voor stap af.

Bij elke stap zie je wat er wordt doorgegeven. Bij de PDP zie je per opgevraagd veld welke autorisatieregels (bijvoorbeeld IRA0002) zijn beoordeeld en met welke uitkomst.

### Zelf raadplegen, als twee verschillende zorgkantoren

1. Open **Token voor eigen queries**. Kies bij *Wie ben je?* **Zorgkantoor, UZOVI 5508 (Nijmegen)** en bij *Wat wil je doen?* **IR raadplegen (naar CIZ)**. Klik op **Haal token op** en kopieer het token.
2. Raadpleeg de indicatie van casus 01A:

   ```bash
   TOKEN='<plak hier het token>'
   curl -s -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
     -d '{"query":"{ wlzIndicatie(where: { wlzindicatieID: { eq: \"22222222-2222-2222-2222-001000000001\" } }) { wlzindicatieID bsn } }"}' \
     http://localhost:4004/ir/graphql
   ```

   Je krijgt de indicatie terug: 5508 is betrokken bij deze cliënt.
3. Haal nu een token op als **Zorgkantoor, UZOVI 5515 (Amsterdam)**, ook *IR raadplegen*, en doe hetzelfde. Nu krijg je **403** met `Policy: Access Denied` en de velden die geweigerd zijn.

**Waarom?** Een zorgkantoor mag een indicatie alleen zien als het erbij betrokken is: als initieel verantwoordelijk zorgkantoor (IRA0001), als uitvoerend zorgkantoor van een toewijzing (IRA0002) of na een overdracht (IRA0004). Voor IRA0002 kijkt de PDP in het Bemiddelingsregister of er een toewijzing is met dit zorgkantoor als uitvoerend zorgkantoor (een PIP-check). Voor 5508 is die er, voor 5515 niet. In de Live Inspector staat die extra raadpleging van het Bemiddelingsregister in de trace, met een paarse *PIP*-badge.

De autorisatieregels staan in `opa/policies/rules/` (één bestand per regel) en zijn ontleend aan `iwlz-specs/<register>/regels/autorisatieregel/`.

## Deel 5 · De keten in beweging: van toewijzing tot levering (15 minuten)

Nu speel je zelf het zorgkantoor en zie je wat er daarna vanzelf gebeurt.

1. Open **Bronhouder spelen** en kies casus **01A**. Je speelt nu zorgkantoor 5508.
2. Kies bij *Wat doe je?* **Nieuwe toewijzing aan een zorgaanbieder**. Vul bij **AGB zorgaanbieder** `12345678` in, kies een leveringsvorm (bijvoorbeeld *Verblijf*), een ingangsdatum en klik op **Wijziging doorvoeren**.
3. Het Bemiddelingsregister legt de toewijzing vast en stuurt zelf de notificaties: naar zorgaanbieder 12345678 (afzender: het zorgkantoor, UZOVI 5508). Je ziet het resultaat onder *In de registers*; in de Live Inspector zie je de notificatie: adresboek → token → PEP → ontvanger.
4. Open het **zorgaanbieder-portaal**: **http://localhost:3002** en kies AGB **12345678**.
   - Onder **Notificaties → Ontvangen** staat de notificatie over de nieuwe toewijzing.
   - Het portaal heeft daarop zelf het dossier opgehaald (toewijzing uit het Bemiddelingsregister, indicatie uit het Indicatieregister, via de PEP) en bij **Cliënten** de cliënt van casus 01A aangemaakt, met een levering. Die levering is naar het Leveringsregister gesynchroniseerd.
5. Het zorgkantoor kan die levering nu raadplegen. Haal een token op als **Zorgkantoor, UZOVI 5508**, *LR raadplegen* (de sandbox heeft één Leveringsregister, dus de genoemde zorgaanbieder maakt niet uit), en vraag de levering op met het `bemiddelingspecificatieID` van de nieuwe toewijzing (te zien onder *In de registers*):

   ```bash
   curl -s -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
     -d '{"query":"{ levering(where: { bemiddelingspecificatieID: { eq: \"<id van de toewijzing>\" } }) { leveringID leveringperiodes { ingangsdatum } } }"}' \
     http://localhost:4004/lr/graphql
   ```

**Wat heb je gezien?** De hele keten: het zorgkantoor wijst toe (bronhouder van het Bemiddelingsregister), het register notificeert de zorgaanbieder, de zorgaanbieder raadpleegt via de PEP en legt de levering vast (bronhouder van het Leveringsregister), en het zorgkantoor raadpleegt de levering. Net als in het echte netwerk komen notificaties uit het register, niet uit het portaal.

Als CIZ kun je op dezelfde pagina een nieuw indicatiebesluit vastleggen (bijvoorbeeld een herindicatie). Het zorgkantoor maakt daar dan eerst een bemiddeling voor aan en wijst daarna toe.

**Terug naar de beginstand:** *Aan de slag* → **Testdata laden**.

## Deel 6 · Je eigen software aansluiten (verder op eigen tempo)

Wil je dat je eigen software de rol van zorgaanbieder overneemt:

1. **Software aansluiten** (stap 1 op *Aan de slag*): kies een test-AGB, bijvoorbeeld 09090001 voor casus 01A, en vul het adres in waarop je software notificaties ontvangt. De sandbox zet dat in het test-adresboek.
2. Je software vraagt een token aan bij de autorisatieserver en raadpleegt de registers via de PEP. Als `audience` gebruik je het adres van het register zelf; zie [HANDLEIDING.md, stap 1](HANDLEIDING.md#stap-1--software-aansluiten).
3. Speel een **Ketentest-reis** of test een **Losse situatie**: links de voorbeeldrun (hoe het hoort), rechts wat jouw software deed.

Een klein werkend voorbeeld (notificatie ontvangen, token aanvragen, raadplegen) staat in [voorbeelden/leverancier](../voorbeelden/leverancier/README.md).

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

## Wat de sandbox wel en niet is

- De koppelvlakken volgen de iStandaarden-specificaties: GraphQL-queries, notificaties, tokens en autorisatieregels. De specificaties staan lokaal in `iwlz-specs/`.
- Waar de specificatie iets niet vastlegt of niet te controleren is, maakt de sandbox een keuze en staat die bij de regel beschreven. Voorbeeld: een zorgkantoor dat na een dossieroverdracht verantwoordelijk wordt, krijgt met de gegevens uit de ZK31 alleen de `wlzIndicatieID` (QIR-0005-ZKn); zie `opa/policies/rules/ira0001.rego`.
- Er zijn geen echte certificaten, geen echt adresboek en geen echte cliënten.
