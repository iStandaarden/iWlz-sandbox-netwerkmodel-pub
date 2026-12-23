---
code: access-evaluation-api
type: authzen-nlgov
titel: NLGov AuthZEN — Access Evaluation API
eigenaar: Logius
spec-url: https://logius-standaarden.github.io/authzen-nlgov/
bron-url: https://github.com/Logius-standaarden/authzen-nlgov/blob/20c05b8a811c9aa791e503988c6ad2403468afa6/sections/access-evaluation-api.md
bron-opgehaald: "2026-12-22"
status: Draft
tags:
  - authzen
  - nlgov
  - logius
  - pdp
  - pep
---

# Access Evaluation API

> [!info] NLGov AuthZEN profiel — sectie `access-evaluation-api`
> Externe Logius-standaard, eigenaar: **Logius**. Canonieke gerenderde versie: https://logius-standaarden.github.io/authzen-nlgov/.
> Deze vault-kopie wordt automatisch ververst via `npm run specs:refresh` (zie `scripts/specs/fetch/authzen-nlgov.js`).

## Volledige tekst (markdown-bron)

# Access Evaluation API {#access-evaluation-api}

The Access Evaluation API defines the message exchange pattern between a PEP and a PDP for executing a single access evaluation.

## The Access Evaluation API Request {#access-evaluation-request}

The Access Evaluation request is an object consisting of four entities previously defined in the Information Model ([[[#information-model]]]):

`subject`:
: REQUIRED. The subject (or principal) of type Subject

`action`:
: REQUIRED. The action (or verb) of type Action.

`resource`:
: REQUIRED. The resource of type Resource.

`context`:
: OPTIONAL. The context (or environment) of type Context.

### Example (non-normative)

<pre class="json example" id="request-example" title="Example Request">
{
  "subject": {
    "type": "user",
    "id": "alice@example.com"
  },
  "resource": {
    "type": "account",
    "id": "123"
  },
  "action": {
    "name": "can_read",
    "properties": {
      "method": "GET"
    }
  },
  "context": {
    "time": "1985-10-26T01:22-07:00"
  }
}
</pre>

## The Access Evaluation API Response {#access-evaluation-response}

The response of the Access Evaluation API consists of the Decision entity as defined in the Information Model ([[[#information-model]]]).

## Bron

- Repo: [Logius-standaarden/authzen-nlgov](https://github.com/Logius-standaarden/authzen-nlgov)
- Bestand: [sections/access-evaluation-api.md](https://github.com/Logius-standaarden/authzen-nlgov/blob/20c05b8a811c9aa791e503988c6ad2403468afa6/sections/access-evaluation-api.md)
- Branch: `develop`
- Opgehaald: 2026-12-22
