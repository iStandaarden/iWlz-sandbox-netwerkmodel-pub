# Voorbeeld-leverancier

`sim-leverancier.js` is een minimale zorgaanbieder-software die tegen de sandbox test. Het laat zien wat jouw software moet doen; het is geen productiecode.

Wat het script doet:

1. Het ontvangt notificaties op `http://localhost:9876/notificatie`.
2. Het leest het test-adresboek dat je in het developer-portaal downloadt. Daarin staan de PEP-adressen, het token-endpoint en de `audience` per register.
3. Per notificatie vraagt het een token aan bij de autorisatieserver en raadpleegt het via de PEP:
   - QBR-0001-ZA: de bemiddelingspecificatie uit de notificatie;
   - QBR-0003-ZA, of QBR-0002-ZA als de toewijzing een einddatum heeft;
   - QIR-0002-ZA: de indicatie.

   Bij een informatieve notificatie doet het alleen de tweede query (QBR-0003-ZA of QBR-0002-ZA). Bij een notificatie over een regiehouder raadpleegt het QBR-0009-ZAr.

## Gebruiken

Je hebt Node.js 18 of nieuwer nodig, en een draaiende sandbox met testdata (zie [docs/HANDLEIDING.md](../../docs/HANDLEIDING.md)).

Het script is zelfstandig: het gebruikt geen npm-pakketten en geen andere bestanden uit de sandbox. Je kunt alleen [`sim-leverancier.js`](sim-leverancier.js) downloaden en het in een willekeurige map zetten, of [de code bekijken op GitHub](https://github.com/iStandaarden/iWlz-sandbox-netwerkmodel-pub/blob/main/voorbeelden/leverancier/sim-leverancier.js).

1. Open in het developer-portaal **Software aansluiten**. Registreer AGB `09090001` met als notificatie-adres `http://localhost:9876/notificatie`. Laat *Via PEP* aan. `localhost` mag: in het adresboek dat de registers in Docker gebruiken, maakt de sandbox er `host.docker.internal` van. In het test-adresboek dat je downloadt, blijft `localhost` staan.
2. Klik in blok 2 op **Download test-adresboek**. Je browser slaat het op als `iwlz_services.json`, meestal in je map Downloads.
3. Start het script met het AGB en het pad naar het adresboek. Vanuit de map van je clone:

   ```bash
   node voorbeelden/leverancier/sim-leverancier.js 09090001 ~/Downloads/iwlz_services.json
   ```

   Of vanuit de map waarin je het losse script hebt gezet:

   ```bash
   node sim-leverancier.js 09090001 ~/Downloads/iwlz_services.json
   ```

   Laat je het pad weg, dan zoekt het script `adresboek.json` in de map waar je het start.

4. Open in het developer-portaal **Losse situatie testen**. Kies casus `01A`, situatie *Nieuwe toewijzing*, het tabblad **Test met mijn software** en klik op **Test opnieuw**. Een ketentest-reis kan ook. Het script logt elke notificatie en elke query met de HTTP-status.

Gebruik het AGB van de zorgaanbieder uit de casus. Een ander poortnummer kan met `PORT=9877 node ...`; pas dan ook het notificatie-adres aan.

## Wat het script niet doet

- Het heeft geen eigen Leveringsregister en verstuurt geen notificaties. De stappen van een ketentest-reis waarin de zorgaanbieder bronhouder is, wachten daarom tot je ze afbreekt.
- Bij een informatieve notificatie haalt een echte leverancier de gegevens voor QBR-0003-ZA uit de eigen administratie. Het script heeft die niet en vraagt ze eerst op via de gewone PEP-route `/br/graphql`, buiten de opvang om.
- De query-teksten staan letterlijk onderaan het script en volgen de query-templates van iStandaarden voor zorgaanbieders: [Bemiddelingsregister](https://github.com/iStandaarden/iWlz-bemiddeling/tree/Bemiddelingsregister-1/gql-query/zorgaanbieder) (QBR) en [Indicatieregister](https://github.com/iStandaarden/iWlz-indicatie/tree/Indicatieregister-2/gql-query/zorgaanbieder) (QIR).
