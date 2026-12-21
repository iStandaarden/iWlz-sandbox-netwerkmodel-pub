# Installatie

Lokale installatie van de iWlz Netwerkmodel sandbox. De omgeving draait volledig in Docker Compose; je hebt alleen Docker en Git nodig.

## Vereisten

- **Docker Desktop** of **Docker Engine + Compose v2** (≥ 24.0)
- **Git** (voor het klonen van de repository)
- Optioneel: **[Node.js](#nodejs-installeren-optioneel) 18 of nieuwer**, alleen voor de [voorbeeld-leverancier](../voorbeelden/leverancier/README.md) en de [ketencontrole](#werkt-alles-optioneel)
- **4 GB RAM** vrij voor Docker (de stack gebruikt ruim 0,6 GB)
- **Vrije poorten**: 3002, 3003, 3006, 3010, 4000–4004, 8181, 5432, 5433, 5436, 5437

> DB host-poorten 5432, 5433, 5436 en 5437 zijn default; bij conflict (bijv. lokale PostgreSQL op 5432) kun je ze in `.env` overschrijven via `DB_IR_HOST_PORT`, `DB_BR_HOST_PORT`, `DB_ZA_HOST_PORT`, `DB_LR_HOST_PORT`.
>
> Service host-poorten (3002–3010, 4000–4004, 8181) zijn identiek overschrijfbaar via `ZA_HOST_PORT`, `BR_HOST_PORT`, `LR_HOST_PORT`, `DEV_HOST_PORT`, `ADRESBOEK_HOST_PORT`, `IR_HOST_PORT`, `AUTH_HOST_PORT`, `PDP_HOST_PORT`, `PEP_HOST_PORT`, `OPA_HOST_PORT`. Zie `.env.example` voor de volledige lijst. Poort 443 is alleen nodig voor het optionele mTLS-profiel (zie hieronder).
>
> Containers krijgen namen per Compose-project (bijv. `iwlz-sandbox-netwerkmodel-pub-pep-1`); gebruik `docker compose exec <service> …` en `docker compose logs <service>`. Een andere iWlz-stack op dezelfde machine stoort daardoor niet. Wil je beide tegelijk draaien, geef dan één van de twee andere host-poorten via de variabelen hierboven.

## macOS (Apple Silicon en Intel)

Docker Desktop installeren:

```bash
brew install --cask docker
open -a Docker
```

Wacht tot Docker draait (icoon in menubalk). Daarna:

```bash
git clone https://github.com/iStandaarden/iWlz-sandbox-netwerkmodel-pub.git
cd iWlz-sandbox-netwerkmodel-pub
docker compose up -d
```

Eerste opstart duurt 5–10 minuten (images bouwen + databases initialiseren).

## Linux

```bash
# Docker Engine + Compose
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# Log uit en weer in voor groep-toegang

git clone https://github.com/iStandaarden/iWlz-sandbox-netwerkmodel-pub.git
cd iWlz-sandbox-netwerkmodel-pub
docker compose up -d
```

## Windows (WSL2)

WSL2 + Docker Desktop:

```powershell
wsl --install
```

Installeer Docker Desktop voor Windows en zet *Use WSL2 based engine* aan. In WSL2 (Ubuntu):

```bash
git clone https://github.com/iStandaarden/iWlz-sandbox-netwerkmodel-pub.git
cd iWlz-sandbox-netwerkmodel-pub
docker compose up -d
```

## Node.js installeren (optioneel)

De sandbox zelf draait zonder Node.js op je computer. Je hebt het alleen nodig voor de [voorbeeld-leverancier](../voorbeelden/leverancier/README.md) en de [ketencontrole](#werkt-alles-optioneel). Kijk eerst of je het al hebt:

```bash
node --version
```

Zie je `v18` of hoger, dan ben je klaar. Krijg je een lager nummer of `command not found`, installeer Node.js dan zo:

**macOS**

```bash
brew install node
```

Gebruik je geen Homebrew, download dan het installatieprogramma (LTS-versie) van [nodejs.org](https://nodejs.org/en/download).

**Linux (Ubuntu en Debian) en Windows (WSL2)**

Voer dit op Windows uit in het Ubuntu-venster van WSL2, niet in PowerShell. Het pakket van Ubuntu of Debian zelf kan te oud zijn; daarom gebruik je hier de pakketbron van NodeSource:

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt-get install -y nodejs
```

Voor andere Linux-distributies staan de opties op [nodejs.org](https://nodejs.org/en/download).

Open daarna een nieuw terminalvenster en controleer het opnieuw met `node --version`. `npm install` is niet nodig: de scripts gebruiken geen extra pakketten.

## Eerste keer opstarten controleren

```bash
docker compose ps
```

Alle containers moeten *healthy* of *running* zijn. Als één blijft hangen op *starting*, check:

```bash
docker compose logs <service-naam> | tail -20
```

## Toegang

Open in de browser (2 tabbladen of vensters):

| Portaal | URL |
|---|---|
| Zorgaanbieder-portaal | http://localhost:3002 |
| Developer Portaal (start hier) | http://localhost:3010 |

Hoe je de sandbox daarna gebruikt, staat in de [handleiding](HANDLEIDING.md).

## Testdata laden

De databases starten leeg; zonder testdata geven de registers geen resultaten en start de ketentest-reis niet. Laad de testdata (7 basiscliënten plus de 18 cliënten van de casuïstiek) op een van deze twee manieren:

- in de browser: http://localhost:3010 → *Aan de slag* → **Testdata laden** (en **Testdata leegmaken**);
- in de terminal:

```bash
scripts/seed-testdata.sh            # laden (opnieuw laden zet alles terug in de beginstand)
scripts/seed-testdata.sh --reset    # alleen de testcliënten verwijderen
```

Zie [Testdata](../seed/README.md) voor de cliënten en hun scenario's.

## Werkt alles? (optioneel)

Of de testdata is geladen, zie je aan de tellingen op *Aan de slag*. Wil je weten of de hele keten werkt, met notificaties, tokens en de PEP, draai dan de ketencontrole. Je hebt er [Node.js](#nodejs-installeren-optioneel) voor nodig.

```bash
node scripts/ketencontrole.js
```

Let op: de testdata gaat hierna terug naar de beginstand. Wijzigingen die je zelf in de testcliënten hebt gemaakt, ben je dan kwijt.

## mTLS testen (optioneel)

In productie loopt het verkeer naar de PEP over mTLS (PKIoverheid-certificaten). De sandbox kan dat nabootsen met een nginx-proxy op poort 443. Die start alleen als je het profiel `mtls` aanzet:

```bash
certs/generate-certs.sh                 # test-CA, servercertificaat en clientcertificaten
docker compose --profile mtls up -d
```

Daarna bereik je de PEP via `https://localhost/{ir,br,lr}/graphql` en `https://localhost/notificatie`, met een clientcertificaat uit `certs/clients/` (p12-wachtwoord `iwlz_demo`):

```bash
curl --cacert certs/ca.crt \
     --cert certs/clients/zorgaanbieder-12345678.crt --key certs/clients/zorgaanbieder-12345678.key \
     -H "Authorization: Bearer <token>" -H 'content-type: application/json' \
     -d '{"query":"..."}' https://localhost/br/graphql
```

Zonder geldig clientcertificaat antwoordt de proxy met foutcode `[11]` (HTTP 403). Daarachter gelden dezelfde token- en autorisatieregels als bij `http://localhost:4004`.

## Stoppen

```bash
docker compose down
```

Met verwijdering van de databases:

```bash
docker compose down -v
```

## Bijwerken

```bash
git pull
docker compose build
docker compose up -d
```

## Veelvoorkomende problemen

Zie [Troubleshooting](TROUBLESHOOTING.md) voor concrete oplossingen.
