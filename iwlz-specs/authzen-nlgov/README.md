---
type: authzen-nlgov-overzicht
titel: NLGov AuthZEN profiel (Logius)
eigenaar: Logius
spec-url: https://logius-standaarden.github.io/authzen-nlgov/
bron-repo: https://github.com/Logius-standaarden/authzen-nlgov
bron-branch: develop
bron-commit-sha: 20c05b8a811c9aa791e503988c6ad2403468afa6
bron-opgehaald: "2026-10-23T08:18:27.650Z"
status: Draft
aantal-secties: 16
tags:
  - authzen
  - nlgov
  - logius
  - pdp
  - pep
---

# NLGov AuthZEN profiel

> [!important] Externe Logius-standaard
> Eigenaar: **Logius**. Status: **Draft** (april 2026).
> Canonieke gerenderde versie: https://logius-standaarden.github.io/authzen-nlgov/
> Deze submap is de enige niet-iStandaarden bron in de vault. Reden: het profiel is de upstream-norm voor de PEP↔PDP-interface in dit project (de iWlz-eigen profilering staat in `docs/rfc0052/versie-B-per-regel/RFC0052-versie-B.md`, buiten deze vault). Zonder vault-opname kan `/spec-audit` de PEP↔PDP-laag niet gronden.

## Hoofdstukken

Volgorde uit de ReSpec-bron (`index.html`):

| # | Sectie | Bestand |
|---|--------|---------|
| 1 | Abstract | [[abstract]] |
| 2 | NLGov Profile | [[nlgov-profile]] |
| 3 | Introduction | [[introduction]] |
| 4 | Model | [[model]] |
| 5 | Features | [[features]] |
| 6 | API Version | [[api-version]] |
| 7 | Information Model | [[information-model]] |
| 8 | Access Evaluation API | [[access-evaluation-api]] |
| 9 | Access Evaluations API | [[access-evaluations-api]] |
| 10 | Search APIs | [[search-apis]] |
| 11 | PDP Metadata | [[pdp-metadata]] |
| 12 | Transport | [[transport]] |
| 13 | Security Considerations | [[security]] |
| 14 | IANA Considerations | [[iana]] |
| 15 | Terminology (Appendix A) | [[terminology]] |
| 16 | Acknowledgements (Appendix B) | [[acknowledgements]] |

## Bron

- Repo: [Logius-standaarden/authzen-nlgov](https://github.com/Logius-standaarden/authzen-nlgov)
- Branch: `develop`
- Commit: `20c05b8a811c9aa791e503988c6ad2403468afa6`
- Opgehaald: 2026-10-23T08:18:27.650Z
- Gerenderde spec: https://logius-standaarden.github.io/authzen-nlgov/

## Relatie tot het iWlz-profiel

De iWlz-specifieke profilering van NLGov AuthZEN voor PEP↔PDP staat in `docs/rfc0052/versie-B-per-regel/RFC0052-versie-B.md` (sandbox-eigen document, buiten deze vault).
Bij verschillen tussen NLGov AuthZEN en het iWlz-profiel: het NLGov-profiel is upstream-leidend voor de generieke AuthZEN-interface; het iWlz-profiel is leidend voor iWlz-specifieke aanvullingen (token-claims, scopes, audience).
