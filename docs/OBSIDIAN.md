# De specificaties lezen met Obsidian

In de map [`iwlz-specs/`](../iwlz-specs/) staat een kopie van de iWlz-specificaties van iStandaarden als markdown: ongeveer 1.600 bestanden, één per bedrijfsregel, autorisatieregel, klasse, element, codelijst, GraphQL-query, RFC en pagina uit het afsprakenstelsel. De bestanden verwijzen naar elkaar met links als `[[BRB0017]]`.

Je kunt ze lezen in elke editor of doorzoeken met `grep`. Met [Obsidian](https://obsidian.md), een gratis app voor markdown-mappen, worden die links aanklikbaar en zie je bij elke regel welke andere bestanden ernaar verwijzen. Obsidian is optioneel: de sandbox en de tests werken ook zonder.

De kopie is bedoeld om snel te zoeken, ook zonder internet. Leidend zijn de officiële bronnen van iStandaarden; welke dat zijn en welke versies de sandbox volgt, staat onder [Gebaseerd op](../README.md#gebaseerd-op).

## Instellen (eenmalig, 5 minuten)

1. Installeer Obsidian via [obsidian.md](https://obsidian.md). Een account is niet nodig. Obsidian is er voor macOS, Windows (installatieprogramma) en Linux (AppImage, `.deb`, Flatpak of Snap).
2. Kies in Obsidian **Open folder as vault** (bij een eerdere vault: het vault-icoon linksonder, dan **Manage vaults**).
3. Kies de map `iwlz-specs` in je clone van deze repo, **niet de hoofdmap**. Anders laadt Obsidian ook alle code en wordt het traag.
4. Aanrader: zet onder **Settings → Editor → Default view for new tabs** de weergave op **Reading view**. Dan pas je niet per ongeluk een specificatie aan.

Obsidian bewaart je instellingen in `iwlz-specs/.obsidian/`. Die map staat in `.gitignore` en komt dus niet in git; ieder heeft zijn eigen instellingen.

## Liever geen Obsidian?

Gebruik je al [Visual Studio Code](https://code.visualstudio.com), dan is de extensie [Foam](https://marketplace.visualstudio.com/items?itemName=foam.foam-vscode) een goed alternatief, op macOS, Windows en Linux. Open de map `iwlz-specs` (niet de hoofdmap) met **File → Open Folder**. Foam maakt de `[[…]]`-links aanklikbaar en toont backlinks en een grafiek van de links. Voor de diagrammen in de preview heb je daarnaast de extensie [Markdown Preview Mermaid Support](https://marketplace.visualstudio.com/items?itemName=bierner.markdown-mermaid) nodig. De sneltoetsen in de tabel hieronder gelden alleen voor Obsidian.

Editors zonder ondersteuning voor `[[…]]`-links, zoals Typora of MarkText, kunnen de bestanden wel tonen, maar dan zijn de verwijzingen geen links. Dat geldt ook voor de weergave op GitHub.

## Werken met de vault

| Wat je wilt | Hoe (macOS; op Windows/Linux `Ctrl` in plaats van `Cmd`) |
|---|---|
| Een overzicht | Open `README` (per productset) of `INDEX` (alle artefacten) |
| Direct naar een regel of codelijst | `Cmd+O` en typ de code, bijvoorbeeld `BRA0014` of `COD163` |
| Zoeken in alle teksten | `Cmd+Shift+F` |
| Zien waar een regel naar verwezen wordt | Het paneel **Backlinks** (rechts) |
| De samenhang van één bestand zien | **Open local graph** in het menu `⋯` van de notitie |
| Filteren op soort of productset | Klik op een tag, zoals `#autorisatieregel` of `#leveringsregister-1` |

Elk bestand begint met eigenschappen: code, type, productset, gerelateerde regels en een `bron-url` naar de officiële pagina bij iStandaarden.

## Waar je op moet letten

- **Productsets.** De sandbox volgt Indicatieregister 2, Bemiddelingsregister 1 en Leveringsregister 1. **Indicatieregister 3 is toekomstig**: die bestanden hebben bovenaan een gele waarschuwing.
- **Dezelfde naam, meerdere bestanden.** Ongeveer 380 namen komen in meer dan één productset voor, bijvoorbeeld `Adres.huisnummer` of `COD001`. `Cmd+O` toont het pad bij elke treffer; kies de juiste productset. Een link in de tekst kan naar het bestand in een andere productset springen: controleer de eigenschap `model` bovenaan.
- **Niets aanpassen.** De specificaties zijn eigendom van iStandaarden. Wijzigingen worden bij de volgende update overschreven. Zie je een fout, meld die dan bij iStandaarden.

## Eigen notities

Wil je aantekeningen naast de specificaties bijhouden? Zet ze in de map **`iwlz-specs/_notities/`**. Die map staat in `.gitignore`, wordt bij updates niet aangeraakt en blijft dus van jou. Notities op andere plekken in `iwlz-specs/` kunnen bij een update verdwijnen.

## De specificaties bijwerken

De vault in deze repo is een momentopname. Bij elk bestand staat als `bron-opgehaald` wanneer het is opgehaald; dat verschilt per bestand. Haal nieuwe versies op met `git pull`; Obsidian ziet de wijzigingen direct.
