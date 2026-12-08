---
type: adresboek-services
titel: iWlz Services (electronic services overzicht)
aantal-services: 1
bron-url: https://github.com/iStandaarden/iWlz-Adresboek/blob/main/iWlz_services.json
bron-opgehaald: "2026-10-23"
tags:
  - iwlz
  - adresboek
  - services
---

# iWlz Services — electronic services

iWlz service lijst - versie 0.1 - 12-11-2024

| Gegevensdienst | Weergavenaam | Authorization endpoint | Token endpoint | Systeemrollen |
|----------------|--------------|------------------------|----------------|---------------|
| `CIZ_INDICATIE_TST` | TEST OMGEVING - Wlz Indicatieregister | `https://fictief.test.adres/` | `https://fictief.voorbeeld-autorisatie.punt` | `Register` |

### `CIZ_INDICATIE_TST`

- **Weergavenaam:** TEST OMGEVING - Wlz Indicatieregister
- **Beschrijving:** TEST OMGEVING Voor het raadplegen van het Wlz Indicatieregister
- **Authorization endpoint:** `https://fictief.test.adres/` (TEST OMGEVING - PEP Endpoint)
- **Token endpoint:** `https://fictief.voorbeeld-autorisatie.punt` (TEST OMGEVING - Autorisatieserver)
- **Systeemrollen:**
  - `Register`: `https://test.graphql.end.punt.ciz`


## Bron

- Canoniek: [iWlz_services.json](https://github.com/iStandaarden/iWlz-Adresboek/blob/main/iWlz_services.json)
- Opgehaald: 2026-10-23
