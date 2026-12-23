# iWlz-specs — Obsidian-vault

Eén-op-één conversie van de officiële iWlz-iStandaarden-bronnen naar leesbare markdown met YAML-frontmatter en `[[wikilinks]]`. Open deze map als Obsidian vault, of grep direct vanuit de terminal.

## Productsets

| Productset | Status | Artefacten |
|------------|--------|------------|
| [[bemiddelingsregister-1/README\|Bemiddelingsregister 1]] | actief | 394 |
| [[bemiddelingsregister-1.1/README\|Bemiddelingsregister 1.1 (toekomstig)]] | toekomst | 406 |
| [[indicatieregister-2/README\|Indicatieregister 2]] | actief | 372 |
| [[indicatieregister-3/README\|Indicatieregister 3 (toekomstig)]] | toekomst | 394 |
| [[leveringsregister-1/README\|Leveringsregister 1]] | actief | 280 |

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
- `adresboek/`, `afsprakenstelsel/`, `authzen-nlgov/`, `autorisatiematrix/`, `generiek/` — bronnen die voor alle productsets gelden (zie de tabel hierboven)
- `INDEX.md` — de lijst van alle artefacten
- `_productsets.json` — de status per productset (actief of toekomst)
- `_manifest.json` — per bestand de bron-URL en een controlesom van de opgehaalde bron
- `_notities/` (niet in git) — ruimte voor je eigen aantekeningen; blijft bij een update staan

## Bronnen

- Informatiemodel: de pagina's van `informatiemodel.istandaarden.nl/informatiemodel/iwlz/netwerk/<productset>/`
- GitHub: de repo's van iStandaarden (GraphQL-schema's per register, koppelvlakspecificatie, afsprakenstelsel, generiek, adresboek, autorisatiematrix) en het NLGov AuthZEN-profiel van Logius, elk op een vaste tag of commit
- Elk bestand heeft in de frontmatter een `bron-url` naar de pagina of het bestand waar het vandaan komt.

Welke versie van elke bron de sandbox volgt, staat onder *Gebaseerd op* in de README van de sandbox. Leidend zijn altijd de officiële bronnen.

## Bijwerken

Deze vault is een momentopname en wordt niet met de hand bewerkt. De beheerders van de sandbox halen precies de vastgelegde versies op, bouwen de vault opnieuw op en nemen de verschillen pas over na controle. Elke week wordt gecontroleerd of er nieuwere versies zijn of dat de inhoud van het informatiemodel is veranderd.

Zie [[INDEX]] voor de complete artefact-lijst.

