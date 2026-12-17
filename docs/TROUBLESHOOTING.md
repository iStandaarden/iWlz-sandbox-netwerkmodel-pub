# Troubleshooting

Veelvoorkomende problemen bij installatie, gebruik en spec-updates.

## Containers starten niet

### `Error: bind: address already in use`

Een poort is al in gebruik door iets anders. Vind de boosdoener:

```bash
lsof -i :<poort>
```

Stop het andere proces of kies in `.env` een andere poort (zie [Installatie](INSTALL.md)). De default-poorten zijn: 3002 (ZA), 3003 (BR), 3006 (LR), 3010 (Dev), 4000–4004 (Adresboek/IR/Auth/PDP/PEP), 8181 (OPA) en voor de databases 5432, 5433, 5436 en 5437.

### Container blijft *starting* hangen

```bash
docker compose logs <service> | tail -30
```

Meest voorkomend:

- **`db-* connection refused`** — wacht tot de bijbehorende database *healthy* is. Wegwerken:
  ```bash
  docker compose restart <service>
  ```
- **`role "<user>" does not exist`** — env-vars in compose komen niet overeen met geïnitieerde rol. Bij eerste opstart is dat OK; bij wijziging moet de DB-volume reset:
  ```bash
  docker compose down
  docker volume rm $(docker volume ls -q | grep iwlz-sandbox-netwerkmodel)
  docker compose up -d
  ```

### Apple Silicon (M-chip) build-fout

Sommige base images werken alleen op `linux/amd64`. Forceer in `docker-compose.yml`:

```yaml
platform: linux/amd64
```

## Authenticatie

### Token-aanvraag levert 401

De client-id ontbreekt. Stuur hem mee in de header `x-client-id` of als `client_id` in de body. De autorisatieserver van de sandbox is geen echte VECOZO-omgeving: elke client-id en elk AGB krijgt een token. Een ongeldige scope of een ontbrekende `audience` geeft een 400.

### PEP geeft 401 *JWT ongeldig of ontbreekt* na het herbouwen van de auth-server

De auth-server maakt bij elke start een nieuwe ondertekeningssleutel, met een eigen `kid`. PEP en PDP halen een onbekende sleutel zelf op, en na een sleutelfout halen ze de sleutelset (JWKS) nog één keer opnieuw op (hooguit eens per 30 seconden). Normaal is er dus niets te doen.

Zie je in de PEP-log toch herhaaldelijk `nID JWKS verificatie mislukt` met `invalid signature`, vraag dan een nieuw token aan (een token van vóór de herstart is ondertekend met de oude sleutel). Helpt dat niet, herstart dan PEP en PDP:

```bash
docker compose restart pep pdp
```

### PEP geeft 403

- *Request Does Not Match Scopes*: de scope in het token past niet bij het register of de notificatie die je aanroept.
- *Policy: Access Denied*: de autorisatieregels weigeren het verzoek, bijvoorbeeld omdat de partij in het token niet betrokken is bij de cliënt. Bekijk het besluit:
  ```bash
  docker compose logs opa | tail -10
  docker compose logs pdp | tail -10
  ```
- Controleer of de claims-header alle velden bevat: `rol`, `uzovi`/`agb_code`, `functionaliteit`.

## Codelijsten en specs

### `/api/codelijsten` retourneert oude waarden na update

De loader cachet bij module-load. Restart de container:

```bash
docker compose restart <portaal-naam>
```

## Test-wizard (CLI)

### Scenario faalt op *token expired*

Run het scenario opnieuw. Een token is standaard 5 seconden geldig, tenzij de aanvraag `expires_in` meestuurt (in seconden, hooguit 3600). Een token via *Token voor eigen queries* in het developer-portaal is een uur geldig. Bij herhaald falen: check klok van de container (`docker compose exec <service> date`).

## Database

### *relation "<tabel>" does not exist*

Migraties zijn niet uitgevoerd. Check:

```bash
docker compose logs <register> | grep -i migrat
```

Forceer opnieuw:

```bash
docker compose restart <register>
```

Of bij volledige reset (verlies van data):

```bash
docker compose down
docker volume rm $(docker volume ls -q | grep iwlz-sandbox-netwerkmodel)
docker compose up -d
```

## Performance

### Trage opstart

Het bouwen van images neemt 5–10 minuten bij eerste keer. Daarna gaat het sneller (cache). Voor een snelle herstart van één service:

```bash
docker compose restart <service>
```

### Hoog geheugengebruik

Alle containers samen gebruiken ruim 0,6 GB; houd 4 GB beschikbaar voor Docker. Stop niet-gebruikte services:

```bash
docker compose stop <service>
```

## Hulp vragen

Stel een vraag, meld een bevinding of stel een verbetering voor: [maak een issue aan op GitHub](https://github.com/iStandaarden/iWlz-sandbox-netwerkmodel-pub/issues).
