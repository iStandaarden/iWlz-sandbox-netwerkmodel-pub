# mock-schemas — read-only spec-kopieën

Deze map bevat vendor-kopieën van de officiële iWlz GraphQL-SDL's. Ze worden
door het developer-portaal gebruikt om een spec-conforme GraphQL-mock aan te
bieden via `POST /mock/:register/graphql` (register ∈ `br` | `ir` | `lr`),
zonder authenticatie en zonder PEP. De mock hoort bij de lean GraphQL
Playground (modus "Direct (mock, geen auth)").

## Bestanden

| Bestand | Bron | Versie |
|---|---|---|
| `br.graphql` | `iwlz-specs/bemiddelingsregister-1/graphql/Bemiddelingregister.graphql` | 1.1.1 (2025-04-04) |
| `ir.graphql` | `iwlz-specs/indicatieregister-2/graphql/Indicatieregister.graphql` | 1.7.0 (2025-11-27) |
| `lr.graphql` | `iwlz-specs/leveringsregister-1/graphql/Leveringsregister.graphql` | leveringsregister 1 |

## Regels

- **Read-only.** Deze bestanden zijn een letterlijke kopie van `iwlz-specs/`.
  Ze worden hier alleen gevendord omdat de container `iwlz-specs/` niet
  meemount; wijzig ze niet handmatig.
- **Handmatig synchroniseren bij spec-update.** Er is geen automatische sync.
  Bij een speccupdate: kopieer de nieuwe versie uit `iwlz-specs/` opnieuw
  hierheen, controleer of `@graphql-tools/schema` de SDL nog laadt (zie
  `src/mock-graphql.js`) en werk deze README bij met de nieuwe versie.
- **Geen `@authz`-decoraties.** De mock is expliciet los van PEP/PDP. Als de
  spec ooit `@authz`-directives introduceert moeten die hier verwijderd of
  gestubd worden voordat het bestand hierheen wordt gekopieerd.

## Waarom niet direct uit `iwlz-specs/` lezen?

De Docker-build voor `developer-portaal` kopieert alleen bestanden onder
`services/developer-portaal/`. Rechtstreeks lezen uit `iwlz-specs/` zou een
volume-mount of extra COPY vereisen in de service-Dockerfile, wat de scope
van deze service verbreedt. Vendoring is de simpelste, meest reproduceerbare
oplossing en past bij de rest van de vendor-praktijk in dit repo.
