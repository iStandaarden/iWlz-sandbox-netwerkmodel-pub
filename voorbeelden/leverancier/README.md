# Voorbeeld-leverancier

`sim-leverancier.js` is een minimale zorgaanbieder-software die tegen de sandbox test. Het laat zien wat jouw software moet doen; het is geen productiecode.

Wat het script doet:

1. Het ontvangt notificaties op `http://localhost:9876/notificatie`.
2. Het leest het test-adresboek dat je in het developer-portaal downloadt. Daarin staan de PEP-adressen, het token-endpoint en de `audience` per register.
3. Per notificatie vraagt het een token aan bij de autorisatieserver en raadpleegt het via de PEP:
   - QBR-0001-ZA: de bemiddelingspecificatie uit de notificatie;
   - QBR-0003-ZA, of QBR-0002-ZA als de toewijzing een einddatum heeft;
   - QIR-0002-ZA: de indicatie.

   Bij een informatieve notificatie doet het alleen de tweede query (QBR-0003-ZA of QBR-0002-ZA).

## Gebruiken

Je hebt Node.js 18 of nieuwer nodig, en een draaiende sandbox met testdata (zie [docs/HANDLEIDING.md](../../docs/HANDLEIDING.md)).

1. Open in het developer-portaal **Software aansluiten**. Registreer AGB `09090001` met als notificatie-adres `http://localhost:9876/notificatie`. Laat *Via PEP* aan.
2. Download in blok 2 het test-adresboek en sla het op als `adresboek.json`.
3. Start het script:

   ```bash
   node voorbeelden/leverancier/sim-leverancier.js 09090001 adresboek.json
   ```

4. Start in het developer-portaal een losse situatie (bijvoorbeeld FLOW-ZA-01 bij casus 01A) of een ketentest-reis. Het script logt elke notificatie en elke query met de HTTP-status.

Gebruik het AGB van de zorgaanbieder uit de casus. Een ander poortnummer kan met `PORT=9877 node ...`; pas dan ook het notificatie-adres aan.

## Wat het script niet doet

- Het heeft geen eigen Leveringsregister en verstuurt geen notificaties. De stappen van een ketentest-reis waarin de zorgaanbieder bronhouder is, wachten daarom tot je ze afbreekt.
- Bij een informatieve notificatie haalt een echte leverancier de gegevens voor QBR-0003-ZA uit de eigen administratie. Het script heeft die niet en vraagt ze eerst op via de gewone PEP-route `/br/graphql`, buiten de opvang om.
- De query-teksten komen uit de voorbeeldflow van het developer-portaal (`services/developer-portaal/src/flow-test-engine/flows/flow-za-01.js`). Ze volgen de templates in `iwlz-specs/`.
