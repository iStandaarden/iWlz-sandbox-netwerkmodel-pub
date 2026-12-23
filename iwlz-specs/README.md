# iWlz-specs — Obsidian-vault

Eén-op-één conversie van de officiële iWlz-iStandaarden-bronnen naar leesbare markdown met YAML-frontmatter en `[[wikilinks]]`. Open deze map als Obsidian vault, of grep direct vanuit de terminal.

## Productsets

| Productset | Status | Artefacten |
|------------|--------|------------|
| [[bemiddelingsregister-1/README|Bemiddelingsregister 1]] | actief | 394 |
| [[bemiddelingsregister-1.1/README|bemiddelingsregister-1.1]] | toekomst | 406 |
| [[indicatieregister-2/README|Indicatieregister 2]] | actief | 372 |
| [[indicatieregister-3/README|Indicatieregister 3 (toekomstig)]] | toekomst | 394 |
| [[leveringsregister-1/README|Leveringsregister 1]] | actief | 280 |

## Cross-cutting bronnen (geen productset)

| Bron | Map | Artefacten |
|------|-----|------------|
| [[adresboek/README\|Adresboek (README + services)]] | `adresboek/` | 2 |
| [[afsprakenstelsel/README\|Afsprakenstelsel]] | `afsprakenstelsel/` | 45 |
| [[authzen-nlgov/README\|NLGov AuthZEN profiel (Logius, extern)]] | `authzen-nlgov/` | 17 |
| [[autorisatiematrix/README\|Autorisatiematrix (overkoepelend)]] | `autorisatiematrix/` | 1 |
| [[generiek/README\|Generiek (README + GraphQL-schema)]] | `generiek/` | 2 |

## Mappen

- `<productset>/` — alle artefacten per productset (regels, klassen, elementen, datatypen, codelijsten, processen, erd, graphql, raadplegen)
- `_manifest.json` — content-hashes voor drift-detectie tegen upstream
- `../_raw/` (gitignored) — verse fetch van `informatiemodel.istandaarden.nl` en `github.com/iStandaarden/*`. Cache wordt elke refresh ververst.

## Bronnen

- Informatiemodel: HTTP-crawl van `informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/<productset>/`
- GitHub: `git clone --depth 1` van 8 iStandaarden-repos (zie `scripts/specs/fetch/github.js`)
- Elke gerenderde MD bevat een `bron-url` naar de canonieke pagina/blob.

## Pijplijn

```bash
npm run specs:fetch     # haal upstream binnen naar _raw/
npm run specs:render    # parse + render uit _raw/ (geen netwerk)
npm run specs:refresh   # fetch + render + index
npm run specs:verify -- --strict   # alle artefacten hash-check
```

Zie [[INDEX]] voor de complete artefact-lijst.

