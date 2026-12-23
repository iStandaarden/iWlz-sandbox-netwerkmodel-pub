---
code: model
type: authzen-nlgov
titel: NLGov AuthZEN — Model
eigenaar: Logius
spec-url: https://logius-standaarden.github.io/authzen-nlgov/
bron-url: https://github.com/Logius-standaarden/authzen-nlgov/blob/20c05b8a811c9aa791e503988c6ad2403468afa6/sections/model.md
bron-opgehaald: "2026-12-22"
status: Draft
tags:
  - authzen
  - nlgov
  - logius
  - pdp
  - pep
---

# Model

> [!info] NLGov AuthZEN profiel — sectie `model`
> Externe Logius-standaard, eigenaar: **Logius**. Canonieke gerenderde versie: https://logius-standaarden.github.io/authzen-nlgov/.
> Deze vault-kopie wordt automatisch ververst via `npm run specs:refresh` (zie `scripts/specs/fetch/authzen-nlgov.js`).

## Volledige tekst (markdown-bron)

# Model

By convention, we refer to a service that implements this API as a Policy Decision Point, or PDP. The policy language, architecture, and state management aspects of a PDP are beyond the scope of this specification.

By convention, we refer to a client of the Authorization API as a Policy Enforcement Point, or PEP. Clients may consume the Authorization API for use cases that go beyond enforcement of authorization decisions; for example, the Resource Search API ([[[#resource-search-api]]]) allows a caller to discover the resources on which a subject can perform an action. For consistency, we use the term PEP to describe a client of the API, regardless of the use case.

The Authorization API is defined in a transport-agnostic manner. A normative HTTPS binding is described in Transport ([[[#transport]]]). Other bindings, such as gRPC, may be defined in other profiles of this specification.

Authentication for the Authorization API itself is out of scope for this document, since authentication for APIs is well-documented elsewhere. Support for OAuth 2.0 ([[?RFC6749]]) is RECOMMENDED.

## Bron

- Repo: [Logius-standaarden/authzen-nlgov](https://github.com/Logius-standaarden/authzen-nlgov)
- Bestand: [sections/model.md](https://github.com/Logius-standaarden/authzen-nlgov/blob/20c05b8a811c9aa791e503988c6ad2403468afa6/sections/model.md)
- Branch: `develop`
- Opgehaald: 2026-12-22
