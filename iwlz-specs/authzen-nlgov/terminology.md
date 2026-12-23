---
code: terminology
type: authzen-nlgov
titel: NLGov AuthZEN — Terminology (Appendix A)
eigenaar: Logius
spec-url: https://logius-standaarden.github.io/authzen-nlgov/
bron-url: https://github.com/Logius-standaarden/authzen-nlgov/blob/20c05b8a811c9aa791e503988c6ad2403468afa6/sections/terminology.md
bron-opgehaald: "2026-12-22"
status: Draft
tags:
  - authzen
  - nlgov
  - logius
  - pdp
  - pep
---

# Terminology (Appendix A)

> [!info] NLGov AuthZEN profiel — sectie `terminology`
> Externe Logius-standaard, eigenaar: **Logius**. Canonieke gerenderde versie: https://logius-standaarden.github.io/authzen-nlgov/.
> Deze vault-kopie wordt automatisch ververst via `npm run specs:refresh` (zie `scripts/specs/fetch/authzen-nlgov.js`).

## Volledige tekst (markdown-bron)

# Terminology

<dfn data-lt="Subject">Subject</dfn>

The user or machine principal for whom an authorization decision is being requested.

<dfn data-lt="Resource">Resource</dfn>

The target of the request; the resource about which the Authorization API is being made.

<dfn data-lt="Action">Action</dfn>

The operation the {{Subject}} has attempted on the {{Resource}} in an Authorization API call.

<dfn data-lt="Context">Context</dfn>

The environmental or contextual attributes for this request.

<dfn data-lt="Decision">Decision</dfn>

The value of the evaluation decision made by the PDP: `true` for "allow", `false` for "deny".

<dfn data-lt="PDP">PDP</dfn>

Policy Decision Point. The component or system that provides authorization decisions over the network interface defined here as the Authorization API.

<dfn data-lt="PEP">PEP</dfn>

Policy Enforcement Point. The component or system that requests decisions from the PDP and enforces access to specific requests based on the decisions obtained from the PDP.

## Bron

- Repo: [Logius-standaarden/authzen-nlgov](https://github.com/Logius-standaarden/authzen-nlgov)
- Bestand: [sections/terminology.md](https://github.com/Logius-standaarden/authzen-nlgov/blob/20c05b8a811c9aa791e503988c6ad2403468afa6/sections/terminology.md)
- Branch: `develop`
- Opgehaald: 2026-12-22
