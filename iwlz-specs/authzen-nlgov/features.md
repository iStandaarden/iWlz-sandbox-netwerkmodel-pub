---
code: features
type: authzen-nlgov
titel: NLGov AuthZEN — Features
eigenaar: Logius
spec-url: https://logius-standaarden.github.io/authzen-nlgov/
bron-url: https://github.com/Logius-standaarden/authzen-nlgov/blob/20c05b8a811c9aa791e503988c6ad2403468afa6/sections/features.md
bron-opgehaald: "2026-12-22"
status: Draft
tags:
  - authzen
  - nlgov
  - logius
  - pdp
  - pep
---

# Features

> [!info] NLGov AuthZEN profiel — sectie `features`
> Externe Logius-standaard, eigenaar: **Logius**. Canonieke gerenderde versie: https://logius-standaarden.github.io/authzen-nlgov/.
> Deze vault-kopie wordt automatisch ververst via `npm run specs:refresh` (zie `scripts/specs/fetch/authzen-nlgov.js`).

## Volledige tekst (markdown-bron)

# Features

The core feature of the Authorization API is the Access Evaluation API ([[[#access-evaluation-api]]]), which enables a PEP to determine whether a specific request can be permitted to access a specific resource. The following are non-normative examples:

- Can Alice view document #123?
- Can Alice view document #123 at 16:30 on Tuesday, June 11, 2024?
- Can a manager print?

The Access Evaluations API ([[[#access-evaluations-api]]]) enables execution of multiple evaluations in a single request. The following are non-normative examples:

- Can Alice view documents 123, 234 and 345 on Tuesday, June 11, 2024?
- Can document 123 be viewed by Alice and Bob?

The Search APIs ([[[#search]]]) provide lists of resources, subjects or actions that would be allowed access. The following are non-normative examples:

- Which documents can Alice view?
- Who can view document 123?
- What actions can Alice perform on document 123 on Tuesday, June 11, 2024?

## Bron

- Repo: [Logius-standaarden/authzen-nlgov](https://github.com/Logius-standaarden/authzen-nlgov)
- Bestand: [sections/features.md](https://github.com/Logius-standaarden/authzen-nlgov/blob/20c05b8a811c9aa791e503988c6ad2403468afa6/sections/features.md)
- Branch: `develop`
- Opgehaald: 2026-12-22
