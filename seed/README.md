# Testdata

Een verse sandbox (`docker compose up -d`) start met lege databases. Deze map bevat twee sets fictieve cliënten:

| Set | Cliënten | Databases | Bron |
|---|---|---|---|
| **Basisset** (`seed/testdata/*.sql`) | 7, BSN 999990019 e.v., ZK 5515 | IR, BR, LR, ZA-portaal | met de hand onderhouden; de test-wizard-scenario's verwachten deze set |
| **Casuïstiek** (`seed/testdata/casuistiek/*.sql`) | 18 cliënten / 30 casussen, BSN 999911020 e.v., vooral ZK 5508 | IR, BR, LR | gegenereerd uit de fixtures van het developer-portaal |

De casuïstiek is dezelfde wereld als stap 2 van het developer-portaal (Casuïstiek & testdata, de nep-registers op `/mock/{ir,br,lr}/graphql`). Na het laden staat ze ook in de echte registers: de GraphQL Playground (*Via PEP*), de ketentest-reis, de losse situaties en je eigen queries met een token raadplegen die. Zonder testdata starten de ketentest-reis en de voorbeeldrun (*Via PEP*) niet.

## Laden

**In de browser:** developer-portaal → *Aan de slag* → *Testdata in de registers*: knoppen **Testdata laden** en **Testdata leegmaken**, met tellingen per register.

**Vanuit de repo-root**, met de stack actief (zelfde bestanden, zelfde resultaat):

```bash
scripts/seed-testdata.sh            # verwijderen + opnieuw laden
scripts/seed-testdata.sh --reset    # alleen de testcliënten verwijderen
```

Beide laden of verwijderen altijd beide sets. Herhaald draaien is veilig. Per database draait alles in één transactie (eerst beide resets, dan beide seeds); alleen rijen van de test-BSN's worden verwijderd, andere data blijft staan.

De data gaat rechtstreeks in de databases: er worden geen notificaties verstuurd en er gaat geen verkeer via de PEP. Wil je de keten zien werken, voer dan een mutatie uit via een portaal en volg die in de Live Inspector (http://localhost:3010/#live-inspector).

## Cliënten — basisset

Gebruikte partijen: zorgkantoor Amsterdam (UZOVI 5515) en Nijmegen (5508, ontvangt de overdracht van cliënt 4 en is uitvoerend zorgkantoor bij cliënt 7 en bij de tweede toewijzing van cliënt 2); zorgaanbieders met AGB 12345678, 87654321 en 11223344 (fictief); CIZ (KvK 62253778). BSN's komen uit de fictieve range van het ketentestplan (bijlage 2).

| # | Cliënt | BSN | Situatie | Scenario |
|---|---|---|---|---|
| 1 | Mevrouw De Vries | 999990019 | Verblijf: eenvoudig | Eenvoudigste scenario: één indicatie 5VV, één toewijzing verblijf 100% bij één aanbieder. Geïnspireerd door casus 01A (ketentestplan). |
| 2 | De heer Jansen | 999990020 | MPT: meerdere aanbieders | MPT geleverd door twee aanbieders: 60% bij ZA1, 40% dagbesteding bij ZA2. ZA2 heeft een contract met Nijmegen, dus die toewijzing heeft uitvoerend zorgkantoor 5508 (BRB0070); zo ziet 5508 de levering bij ZA1 alleen via LRA0004 (QLR-0009-ZK). Geïnspireerd door casus 10A (ketentestplan). |
| 3 | Mevrouw Bakker | 999990032 | Overbrugging → Verblijf | Wacht op opname bij voorkeuraanbieder (opname=Nee). Ontvangt MPT als overbrugging bij twee andere aanbieders. CZT bij AGB2 (BRB0049). Geïnspireerd door casus 03A/05A. |
| 4 | De heer Özdemir | 999990044 | Overdracht | Cliënt verhuist van Amsterdam (ZK 5515) naar Nijmegen (ZK 5508). Oude toewijzing ingetrokken per dag vóór overdrachtdatum (BRB0055). DH bij ZA2 na overdracht (BRB0034). |
| 5 | Mevrouw Pieters | 999990056 | Uitgebreid (veel relaties) | Uitgebreide cliënt voor het testen van diepe raadplegingen: meerdere grondslagen, ZZP's, contactpersonen, beperkingen, stoornissen. |
| 6 | De heer De Groot | 999990068 | Historisch (einddatum) | Afgelopen indicatie en beëindigde bemiddeling. DH met einddatum (BRB0048). De einddatum is de laatste dag van de maand vóór het laden, zodat het dossier binnen de inzagetermijn valt (BRA0002, BRA0004, BRA0005). Voor het testen van datum-filters en historische raadplegingen. |
| 7 | Mevrouw Visser | 999990081 | Zorgkantoor in een andere regio | Woont in Amsterdam (verantwoordelijk zorgkantoor 5515); toewijzing verblijf bij AGB 11223344, die een contract heeft met Nijmegen, dus uitvoerend zorgkantoor 5508 (BRB0070). Levering met leverings- en behandelingsperiode. Hier krijgt 5508 toegang alleen via IRA0002 en LRA0001, en 5515 tot de LR-gegevens alleen via LRA0002: `scripts/autorisatiecontrole.js` controleert die regels hiermee elk afzonderlijk. |

## Cliënten — casuïstiek

De 18 cliënten en 30 casussen (directe opname, overbrugging met MPT of VPT, wisseling van leveringsvorm, MPT met extra budget of meerdere aanbieders, MPT+PGB, afstel, deeltijdverblijf, …) staan met hun verhaal en data in het developer-portaal onder *Casuïstiek & testdata* (http://localhost:3010/#voorbeelddata). Partijen: vooral zorgkantoor 5508, plus 5501, 5504, 5515 en 5525 voor de andere woonregio's; zorgaanbieders met AGB 09090001 t/m 09090018 (fictief).

Omzetting naar de registers, waar het datamodel meer vraagt dan de fixtures:

- **IR-cliënt**: `leefeenheid` `'1'` (COD478), `naamgebruik` `'1'` (COD700), `geheime_client` `'2'` (COD260). Geen adres, net als de nep-IR.
- **BR-cliënt**: `uzovi` van de woonregio van de cliënt (multitenant: uniek op BSN + UZOVI).
- **LR-cliënt**: één rij per combinatie van cliënt en zorgaanbieder (uniek op BSN + AGB). De eerste combinatie houdt het cliënt-ID van de fixtures, volgende krijgen een vast afgeleid UUID.
- **LR-levering**: AGB = instelling van de bemiddelingspecificatie; verantwoordelijk en uitvoerend zorgkantoor uit BR.
- **Lege velden** krijgen de kolom-default.

Verschil met de nep-registers: het echte register geeft lege lijsten als `[]` (de nep-registers `null`) en tijdstippen in UTC (zelfde moment).

## Bestanden

`seed/testdata/` bevat per database twee bestanden:

| Bestand | Inhoud |
|---|---|
| `<database>.reset.sql` | Verwijdert de testcliënten (op BSN, kind vóór ouder) |
| `<database>.seed.sql` | Voegt ze toe, per cliënt gegroepeerd en per regel toegelicht |

`seed/testdata/casuistiek/` heeft hetzelfde paar voor `indicatieregister`, `bemiddelingsregister`, `leveringsregister` en `zorgaanbieder`. Voor het zorgaanbieder-portaal is alleen de reset gevuld: de casuïstiek heeft geen portaalgegevens, maar het portaal maakt ze zelf aan zodra een casus een toewijzing aan zijn AGB krijgt. De reset ruimt die op, zodat ze niet blijven verwijzen naar LR-cliënten die bij het opnieuw laden zijn verwijderd.

Databases: `indicatieregister`, `bemiddelingsregister`, `leveringsregister` en `zorgaanbieder` (lokale ZA-data + caches). Het CIZ en de zorgkantoren speelt de sandbox zelf, zonder eigen database: zie *Bronhouder spelen* in het developer-portaal.
