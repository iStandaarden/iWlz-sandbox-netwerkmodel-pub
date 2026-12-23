# Componenten en versies

Welke software de sandbox gebruikt, in welke versie, en waarvoor. Dit is een momentopname.

Peildatum: 23 december 2026. Gemeten in de draaiende containers.

## In het kort

- **9 Node-services**, allemaal op `node:24-alpine` (Node 24.24.0, Alpine 3.25.1). Bij het bouwen worden de Alpine-pakketten bijgewerkt (`apk upgrade`), zodat beveiligingsfixes er ook in zitten als het Node-image nog niet vernieuwd is.
- **15 libraries**: 12 voor de werking, 3 alleen voor tests.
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
| opa | Open Policy Agent: voert de autorisatieregels uit (`opa/policies/`) | `openpolicyagent/opa:1.23.3` |
| db-indicatieregister, db-bemiddelingsregister, db-leveringsregister, db-zorgaanbieder | Database per register en voor het zorgaanbieder-portaal | `postgres:16-alpine` |
| nginx-mtls | mTLS-proxy, alleen met `docker compose --profile mtls up -d` | `nginx:1.31-alpine` |

## Libraries per service

Geïnstalleerde versie per service. Een lege cel betekent dat de service de library niet gebruikt. Afkortingen: AB adresboek, AS auth-server, BR, IR en LR de registers, DEV developer-portaal, ZA zorgaanbieder-portaal.

| Library | Waarvoor | AB | AS | BR | IR | LR | PDP | PEP | ZA | DEV |
|---|---|---|---|---|---|---|---|---|---|---|
| `express` | Webserver: HTTP-routes en middleware van elke service | 5.3.0 | 5.3.0 | 5.3.0 | 5.3.0 | 5.3.0 | 5.3.0 | 5.3.0 | 5.3.0 | 5.3.0 |
| `graphql` | GraphQL-kern: queries parsen, valideren en uitvoeren | | | 17.1.0 | 17.1.0 | 17.1.0 | | 17.1.0 | | 17.1.0 |
| `graphql-yoga` | GraphQL-server achter het `/graphql`-endpoint van de registers | | | 6.2.0 | 6.2.0 | 6.2.0 | | | | |
| `@graphql-yoga/plugin-csrf-prevention` | Weigert verzoeken zonder de vereiste header (CSRF) | | | 4.2.0 | 4.2.0 | 4.2.0 | | | | |
| `@graphql-yoga/plugin-disable-introspection` | Zet schema-introspectie uit | | | 3.2.0 | 3.2.0 | 3.2.0 | | | | |
| `@graphql-tools/schema` | Uitvoerbaar schema voor de mock-GraphQL van de test-wizard | | | | | | | | | 11.0.11 |
| `pg` | PostgreSQL-client voor de eigen database | | | 8.23.1 | 8.23.1 | 8.23.1 | | | 8.23.1 | 8.23.1 |
| `jose` | JWT ondertekenen (auth-server) en verifiëren tegen de JWKS (PEP, PDP) | | 6.3.1 | | | | 6.3.1 | 6.3.1 | | |
| `winston` | Gestructureerde logging | | 3.19.0 | 3.19.0 | 3.19.0 | 3.19.0 | 3.19.0 | 3.19.0 | 3.19.0 | |
| `@opentelemetry/api` | Tracing-API: actieve trace- en span-context | 1.10.0 | 1.10.0 | 1.10.0 | 1.10.0 | 1.10.0 | 1.10.0 | 1.10.0 | 1.10.0 | 1.10.0 |
| `@opentelemetry/sdk-trace` | Maakt TraceId en SpanId aan (RFC0022a, X-B3-headers) | 3.2.0 | 3.2.0 | 3.2.0 | 3.2.0 | 3.2.0 | 3.2.0 | 3.2.0 | 3.2.0 | 3.2.0 |
| `cors` | CORS-headers voor aanroepen vanuit de browser | 2.8.6 | | 2.8.6 | 2.8.6 | 2.8.6 | | | | |
| `nock` *(test)* | Nagebootst HTTP-verkeer naar OPA in de PDP-tests | | | | | | 15.0.7 | | | |
| `ajv` *(test)* | JSON-schemavalidatie in de PEP-tests | | | | | | | 8.20.0 | | |
| `ajv-formats` *(test)* | Extra formaten (datum, uri) voor `ajv` | | | | | | | 3.0.1 | | |

De test-libraries zitten niet in de images; hun versie komt uit `package-lock.json`.

HTTP-verzoeken tussen services gaan via de ingebouwde `fetch` van Node, met een kleine eigen laag in `src/fetch-client.js` per service. Daar is geen library voor nodig.

## Images zonder Node

| Image | In gebruik | Opmerking |
|---|---|---|
| `openpolicyagent/opa` | 1.23.3 | |
| `postgres:16-alpine` | 16.16 | |
| `nginx:1.31-alpine` | 1.31.11 | Alleen met het profiel `mtls`; gemeten in het image, niet in een draaiende container |
