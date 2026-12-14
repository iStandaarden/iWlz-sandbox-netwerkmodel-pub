# Componenten en versies

Welke software de sandbox gebruikt, in welke versie, en waarvoor. Dit is een momentopname.

Peildatum: 14 december 2026, release v0.3.2. Gemeten in de draaiende containers; zie [Hoe gemeten](#hoe-gemeten) om het zelf na te doen.

## In het kort

- **9 Node-services**, allemaal op `node:24-alpine` (Node 24.24.0, Alpine 3.25).
- **15 libraries**: 12 voor de werking, 3 alleen voor tests.
- **Alle 15 op de nieuwste versie** op npm.
- **0 meldingen van `npm audit`** in de 9 services, op elk niveau.
- **3 images zonder Node**: PostgreSQL, OPA en nginx (nginx alleen voor mTLS).

## Services

| Service | Wat het doet | Image |
|---|---|---|
| adresboek | Test-adresboek: per partij de adressen voor tokens, registers en notificaties | `node:24-alpine` |
| auth-server | Geeft tokens uit (RFC0014) | `node:24-alpine` |
| pep | Policy Enforcement Point: elk verzoek aan een register en elke notificatie gaat hierdoor | `node:24-alpine` |
| pdp | Policy Decision Point: vraagt OPA om een besluit per verzoek | `node:24-alpine` |
| indicatieregister | Indicatieregister (IR), GraphQL | `node:24-alpine` |
| bemiddelingsregister | Bemiddelingsregister (BR), GraphQL | `node:24-alpine` |
| leveringsregister | Leveringsregister (LR), GraphQL | `node:24-alpine` |
| zorgaanbieder-portaal | Portaal van een zorgaanbieder: verwerkt notificaties, registreert leveringen | `node:24-alpine` |
| developer-portaal | Aan de slag, Bronhouder spelen, testen, Live Inspector | `node:24-alpine` |
| opa | Open Policy Agent: voert de autorisatieregels uit (`opa/policies/`) | `openpolicyagent/opa:1.23.0` |
| db-indicatieregister, db-bemiddelingsregister, db-leveringsregister, db-zorgaanbieder | Database per register en voor het zorgaanbieder-portaal | `postgres:16-alpine` |
| nginx-mtls | mTLS-proxy, alleen met `docker compose --profile mtls up -d` | `nginx:1.31-alpine` |

## Libraries per service

Geïnstalleerde versie per service. Een lege cel betekent dat de service de library niet gebruikt. Afkortingen: AB adresboek, AS auth-server, BR, IR en LR de registers, DEV developer-portaal, ZA zorgaanbieder-portaal.

| Library | Waarvoor | AB | AS | BR | IR | LR | PDP | PEP | ZA | DEV | Nieuwste |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `express` | Webserver: HTTP-routes en middleware van elke service | 5.3.0 | 5.3.0 | 5.3.0 | 5.3.0 | 5.3.0 | 5.3.0 | 5.3.0 | 5.3.0 | 5.3.0 | 5.3.0 |
| `graphql` | GraphQL-kern: queries parsen, valideren en uitvoeren | | | 17.1.0 | 17.1.0 | 17.1.0 | | 17.1.0 | | 17.1.0 | 17.1.0 |
| `graphql-yoga` | GraphQL-server achter het `/graphql`-endpoint van de registers | | | 6.2.0 | 6.2.0 | 6.2.0 | | | | | 6.2.0 |
| `@graphql-yoga/plugin-csrf-prevention` | Weigert verzoeken zonder de vereiste header (CSRF) | | | 4.2.0 | 4.2.0 | 4.2.0 | | | | | 4.2.0 |
| `@graphql-yoga/plugin-disable-introspection` | Zet schema-introspectie uit | | | 3.2.0 | 3.2.0 | 3.2.0 | | | | | 3.2.0 |
| `@graphql-tools/schema` | Uitvoerbaar schema voor de mock-GraphQL van de test-wizard | | | | | | | | | 11.0.10 | 11.0.10 |
| `pg` | PostgreSQL-client voor de eigen database | | | 8.23.1 | 8.23.1 | 8.23.1 | | | 8.23.1 | 8.23.1 | 8.23.1 |
| `jose` | JWT ondertekenen (auth-server) en verifiëren tegen de JWKS (PEP, PDP) | | 6.3.1 | | | | 6.3.1 | 6.3.1 | | | 6.3.1 |
| `winston` | Gestructureerde logging | | 3.19.0 | 3.19.0 | 3.19.0 | 3.19.0 | 3.19.0 | 3.19.0 | 3.19.0 | | 3.19.0 |
| `@opentelemetry/api` | Tracing-API: actieve trace- en span-context | 1.10.0 | 1.10.0 | 1.10.0 | 1.10.0 | 1.10.0 | 1.10.0 | 1.10.0 | 1.10.0 | 1.10.0 | 1.10.0 |
| `@opentelemetry/sdk-trace` | Maakt TraceId en SpanId aan (RFC0022a, X-B3-headers) | 3.1.2 | 3.1.2 | 3.1.2 | 3.1.2 | 3.1.2 | 3.1.2 | 3.1.2 | 3.1.2 | 3.1.2 | 3.1.2 |
| `cors` | CORS-headers voor aanroepen vanuit de browser | 2.8.6 | | 2.8.6 | 2.8.6 | 2.8.6 | | | | | 2.8.6 |
| `nock` *(test)* | Nagebootst HTTP-verkeer naar OPA in de PDP-tests | | | | | | 15.0.7 | | | | 15.0.7 |
| `ajv` *(test)* | JSON-schemavalidatie in de PEP-tests | | | | | | | 8.20.0 | | | 8.20.0 |
| `ajv-formats` *(test)* | Extra formaten (datum, uri) voor `ajv` | | | | | | | 3.0.1 | | | 3.0.1 |

De test-libraries zitten niet in de images; hun versie komt uit `package-lock.json`.

HTTP-verzoeken tussen services gaan via de ingebouwde `fetch` van Node, met een kleine eigen laag in `src/fetch-client.js` per service. Daar is geen library voor nodig.

## Images zonder Node

| Image | In gebruik | Nieuwste | Opmerking |
|---|---|---|---|
| `openpolicyagent/opa` | 1.23.0 | 1.23.2 | Twee patch-versies achter |
| `postgres:16-alpine` | 16.16 | 16.16 binnen versie 16 | Nieuwste major is 19; 16 krijgt nog onderhoud |
| `nginx:1.31-alpine` | 1.31 | 1.31 | Alleen met het profiel `mtls`; niet gemeten in een draaiende container |

## Pakketten per service

Aantal pakketten in `package-lock.json`, inclusief indirecte dependencies. *In de image* is wat `npm ci --omit=dev` installeert.

| Service | In de image | Inclusief test |
|---|---:|---:|
| adresboek | 72 | 72 |
| auth-server | 98 | 98 |
| bemiddelingsregister | 145 | 145 |
| indicatieregister | 145 | 145 |
| leveringsregister | 145 | 145 |
| pdp | 104 | 112 |
| pep | 105 | 111 |
| zorgaanbieder-portaal | 117 | 117 |
| developer-portaal | 97 | 97 |
| **Totaal** | **1028** | **1042** |

## Hoe gemeten

Met een draaiende stack (`docker compose up -d`):

```bash
# Geïnstalleerde versie van een library in een service
docker compose exec pep node -p "require('/app/node_modules/jose/package.json').version"

# Nieuwste versie op npm
npm view jose version

# Kwetsbaarheden, per service
cd services/pep && npm audit

# Versie van Node, PostgreSQL en OPA
docker compose exec pep node --version
docker compose exec db-indicatieregister postgres --version
docker compose exec opa /opa version
```

Nieuwste image-versies komen van Docker Hub (PostgreSQL, nginx, Node) en van de releases van OPA op GitHub.
