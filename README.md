# iWlz-sandbox-netwerkmodel

Een sandbox van het iWlz-netwerkmodel die je op je eigen computer draait. De omgeving bevat de drie registers (Indicatieregister, Bemiddelingsregister en Leveringsregister), de gedeelde voorzieningen (adresboek, autorisatieserver, PEP, PDP met OPA), een zorgaanbieder-portaal en het developer-portaal, waarin je ook zelf het CIZ of een zorgkantoor speelt. De koppelvlakken volgen de iStandaarden-specificaties. Alle gegevens zijn fictief.

De sandbox is bedoeld voor:

- **iedereen die wil zien hoe het netwerk werkt**: casussen bekijken, queries uitvoeren, het verkeer door de keten volgen;
- **softwareleveranciers** die hun software willen aansluiten en testen alsof ze deelnemer zijn.

## Wat de sandbox wel en niet is

> [!IMPORTANT]
> De sandbox is een demo en simulatie van het iWlz-netwerkmodel. Hij is **niet bedoeld voor productie**: gebruik hem niet in een echte omgeving en voer er geen echte cliëntgegevens in.
>
> Aan de sandbox is met veel zorg gewerkt, maar er kunnen verschillen zijn met de actuele specificaties. De officiële specificaties van iStandaarden zijn altijd leidend. Wijzigingen daarin verwerken we zo snel mogelijk in de sandbox. Op welke versies de sandbox nu is gebaseerd, staat onder [Gebaseerd op](#gebaseerd-op).
>
> De autorisatieregels zijn in de sandbox uitgewerkt in eigen Rego-policies (OPA), gemaakt op basis van de gepubliceerde autorisatieregels, toegangscontroles en autorisatiematrix. Het zijn **niet de policies die in productie draaien**. De uitkomst van de controle hoort dezelfde te zijn, maar de opbouw verschilt. Het staat op de planning om dat gelijk te trekken; daarvoor moeten de Rego-policies van productie eerst openbaar beschikbaar zijn.

- De koppelvlakken volgen de iStandaarden-specificaties: GraphQL-queries, notificaties, tokens en autorisatieregels.
- Waar de specificatie iets niet vastlegt of niet te controleren is, maakt de sandbox een keuze en staat die bij de regel beschreven.
- Er zijn geen echte certificaten, geen echt adresboek en geen echte cliënten.

## Gebaseerd op

De specificaties van het netwerkmodel staan op drie plekken:

- [Informatiemodel iStandaarden](https://informatiemodel.istandaarden.nl/): per register het gegevensmodel, de regels, codelijsten en datatypen.
- [Koppelvlakspecificaties Netwerkmodel](https://istandaarden.github.io/koppelvlakspecificatie-netwerkmodel/): use-cases voor raadplegen, toegangscontrole, notificaties en autorisatiematrix, met links naar de GraphQL-schema's en query-templates.
- [Afsprakenstelsel iWlz](https://istandaarden.github.io/Afsprakenstelsel-iWlz/): de afspraken, architectuur en diensten van het netwerk.

De sandbox is gebaseerd op deze versies:

<!-- bronnen:begin -->
Peildatum: **22 december 2026**. Versies en status zijn die van dat moment.

| Specificatie | Versie | Informatiemodel | Status | Bronnen |
|---|---|---|---|---|
| **Indicatieregister 2** | v1.7.1 | 1.6.2 (24-06-2026) | in productie | [informatiemodel](https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/indicatieregister-2/), [koppelvlak](https://istandaarden.github.io/koppelvlakspecificatie-netwerkmodel/v1.0.2/indicatieregister/indicatieregister-2/), [GraphQL-schema](https://github.com/iStandaarden/iWlz-indicatie/tree/Indicatieregister-2/v1.7.1/gql-specificatie), [query-templates](https://github.com/iStandaarden/iWlz-indicatie/tree/Indicatieregister-2/v1.7.1/gql-query) |
| **Bemiddelingsregister 1** | v1.3.1 | 1.6.3 (07-09-2026) | in productie | [informatiemodel](https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/bemiddelingsregister-1/), [koppelvlak](https://istandaarden.github.io/koppelvlakspecificatie-netwerkmodel/v1.0.2/bemiddelingsregister/bemiddelingsregister-1/), [GraphQL-schema](https://github.com/iStandaarden/iWlz-bemiddeling/tree/Bemiddelingsregister-1/v1.3.1/gql-specificatie), [query-templates](https://github.com/iStandaarden/iWlz-bemiddeling/tree/Bemiddelingsregister-1/v1.3.1/gql-query) |
| **Leveringsregister 1** | v1.0.0-rc.6 | 1.0.0-rc4 (24-06-2026) | in ontwikkeling | [informatiemodel](https://informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/leveringsregister-1/), [koppelvlak](https://istandaarden.github.io/koppelvlakspecificatie-netwerkmodel/v1.0.2/leveringsregister/leveringsregister-1/), [GraphQL-schema](https://github.com/iStandaarden/iWlz-levering/tree/Leveringsregister-1/v1.0.0-rc.6/gql-specificatie), [query-templates](https://github.com/iStandaarden/iWlz-levering/tree/Leveringsregister-1/v1.0.0-rc.6/gql-query) |
| **Koppelvlakspecificaties** | v1.0.2 (30-11-2026) | | | [use-cases, toegangscontrole en notificaties](https://istandaarden.github.io/koppelvlakspecificatie-netwerkmodel/v1.0.2/) |
| **Afsprakenstelsel iWlz** | v1.0.7 (30-11-2026) | | | [afspraken en architectuur](https://istandaarden.github.io/Afsprakenstelsel-iWlz/v1.0.7/) |

Nog niet in de sandbox verwerkt: Indicatieregister 3 en Bemiddelingsregister 1.1.
<!-- bronnen:eind -->

De links naar het informatiemodel tonen altijd de nieuwste versie van die release; de andere links horen bij de genoemde versie.

## Snel starten

Je hebt Docker Desktop (of Docker Engine met Compose v2) en Git nodig.

```bash
git clone https://github.com/iStandaarden/iWlz-sandbox-netwerkmodel-pub.git
cd iWlz-sandbox-netwerkmodel-pub
docker compose up -d
```

De eerste keer duurt dit 5 tot 10 minuten. Open daarna **http://localhost:3010** (het developer-portaal) en klik op *Aan de slag* → **Testdata laden**. Daarna neemt de [walkthrough](docs/WALKTHROUGH.md) je mee door de sandbox.

### Stoppen en wissen
Stoppen: `docker compose down` (data blijft bewaard) of `docker compose down -v` (wist ook de databases).

## Documentatie

| Document | Inhoud |
|---|---|
| [Ketenmodel](docs/KETENMODEL.md) | Interactief model van de keten, van indicatie tot levering; zonder installatie te bekijken in je browser |
| [Walkthrough](docs/WALKTHROUGH.md) | Walkthrough in een uur: één casus door de hele keten, van raadplegen en weigeren tot toewijzing en levering |
| [Handleiding](docs/HANDLEIDING.md) | Gebruikershandleiding: opstarten, testdata, de drie stappen in het developer-portaal, hulpmiddelen |
| [Installatie](docs/INSTALL.md) | Installatie per besturingssysteem, poorten, optionele mTLS |
| [Troubleshooting](docs/TROUBLESHOOTING.md) | Oplossingen voor veelvoorkomende problemen |
| [Specificaties lezen met Obsidian](docs/OBSIDIAN.md) | De meegeleverde kopie van de specificaties lezen en doorzoeken met Obsidian |
| [Componenten en versies](docs/COMPONENTEN.md) | Services, libraries en hun versies |
| [Testdata](seed/README.md) | De fictieve cliënten en casussen in de testdata |
| [Voorbeeld-leverancier](voorbeelden/leverancier/README.md) | Voorbeeldscript van zorgaanbieder-software: notificaties ontvangen, token aanvragen, raadplegen via de PEP |

## Adressen

| Onderdeel | Adres |
|---|---|
| Developer-portaal (begin hier) | http://localhost:3010 |
| Zorgaanbieder-portaal | http://localhost:3002 |
| PEP (ingang van de registers: `/ir/graphql`, `/br/graphql`, `/lr/graphql`) | http://localhost:4004 |

Alle poorten zijn aan te passen via `.env`; zie [Installatie](docs/INSTALL.md).

## Vereisten

- Docker Desktop of Docker Engine met Compose v2 (≥ 24.0)
- Git
- 4 GB RAM beschikbaar voor Docker (de stack zelf gebruikt ruim 0,6 GB)
- Vrije poorten 3002, 3003, 3006, 3010, 4000–4004, 8181 en 5432, 5433, 5436, 5437

## Bijdragen

De sandbox wordt onderhouden door iStandaarden. Vragen, fouten en voorstellen kun je melden via de [issues](https://github.com/iStandaarden/iWlz-sandbox-netwerkmodel-pub/issues). De specificaties zijn eigendom van iStandaarden; zie [Gebaseerd op](#gebaseerd-op).
