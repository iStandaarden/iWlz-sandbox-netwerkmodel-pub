# iWlz-sandbox-netwerkmodel

Een sandbox van het iWlz-netwerkmodel die je op je eigen computer draait. De omgeving bevat de drie registers (Indicatieregister, Bemiddelingsregister en Leveringsregister), de gedeelde voorzieningen (adresboek, autorisatieserver, PEP, PDP met OPA) een zorgaanbieder-portaal en het developer-portaal, waarin je ook zelf het CIZ of een zorgkantoor speelt. De koppelvlakken volgen de iStandaarden-specificaties. Alle gegevens zijn fictief.

De sandbox is bedoeld voor:

- **iedereen die wil zien hoe het netwerk werkt**: casussen bekijken, queries uitvoeren, het verkeer door de keten volgen;
- **softwareleveranciers** die hun software willen aansluiten en testen alsof ze deelnemer zijn.

## Snel starten

Je hebt Docker Desktop (of Docker Engine met Compose v2) en Git nodig.

```bash
git clone https://github.com/iStandaarden/iWlz-sandbox-netwerkmodel-pub.git
cd iWlz-sandbox-netwerkmodel-pub
docker compose up -d
```

De eerste keer duurt dit 5 tot 10 minuten. Open daarna **http://localhost:3010** (het developer-portaal) en klik op *Aan de slag* → **Testdata laden**. Daarna neemt de [walkthrough](docs/WALKTHROUGH.md) je mee door de sandbox.

Stoppen: `docker compose down` (data blijft bewaard) of `docker compose down -v` (alles wissen).

## Documentatie

| Document | Inhoud |
|---|---|
| [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md) | Walkthrough in een uur: één casus door de hele keten, van raadplegen en weigeren tot toewijzing en levering |
| [docs/HANDLEIDING.md](docs/HANDLEIDING.md) | Gebruikershandleiding: opstarten, testdata, de drie stappen in het developer-portaal, hulpmiddelen |
| [docs/INSTALL.md](docs/INSTALL.md) | Installatie per besturingssysteem, poorten, optionele mTLS |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Oplossingen voor veelvoorkomende problemen |
| [docs/OBSIDIAN.md](docs/OBSIDIAN.md) | De specificaties in `iwlz-specs/` lezen met Obsidian: instellen, zoeken, eigen notities |
| [docs/COMPONENTEN.md](docs/COMPONENTEN.md) | Services, libraries en hun versies, met hoe je ze zelf meet |
| [seed/README.md](seed/README.md) | De fictieve cliënten en casussen in de testdata |

## Adressen

| Onderdeel | Adres |
|---|---|
| Developer-portaal (begin hier) | http://localhost:3010 |
| Zorgaanbieder-portaal | http://localhost:3002 |
| PEP (ingang van de registers: `/ir/graphql`, `/br/graphql`, `/lr/graphql`) | http://localhost:4004 |

Alle poorten zijn aan te passen via `.env`; zie [docs/INSTALL.md](docs/INSTALL.md).

## Vereisten

- Docker Desktop of Docker Engine met Compose v2 (≥ 24.0)
- Git
- 4 GB RAM beschikbaar voor Docker (de stack zelf gebruikt ruim 0,6 GB)
- Vrije poorten 3002, 3003, 3006, 3010, 4000–4004, 8181 en 5432, 5433, 5436, 5437

## Bijdragen

De sandbox wordt onderhouden in [iStandaarden/iWlz-sandbox-netwerkmodel](https://github.com/iStandaarden/iWlz-sandbox-netwerkmodel). Daar staan ook de werkafspraken, de architectuurregels en de tests voor wie aan de sandbox zelf wil bijdragen. De officiële specificaties staan in [iwlz-specs/](iwlz-specs/) en zijn eigendom van iStandaarden.
