#!/usr/bin/env bash
# Stelt de bron voor de documentatiesite samen in .site-bron/ (zie mkdocs.yml).
# - README.md wordt index.md; docs/, seed/README.md en voorbeelden/leverancier/
#   houden hun plek, zodat de relatieve links in de markdown blijven werken.
# - Links naar iwlz-specs/ (niet op de site) worden GitHub-links.
# - De huisstijl uit site-stijl/ gaat mee.
# - Het voorbeeldscript krijgt een eigen pagina en staat er ook als download.
# Gebruik: scripts/bouw-site-bron.sh && mkdocs serve   (of: mkdocs build)
set -euo pipefail
cd "$(dirname "$0")/.."

BRON=.site-bron
GITHUB=https://github.com/iStandaarden/iWlz-sandbox-netwerkmodel-pub/tree/main

rm -rf "$BRON"
mkdir -p "$BRON/docs" "$BRON/seed" "$BRON/voorbeelden/leverancier"

cp README.md "$BRON/index.md"
find docs -maxdepth 1 -name '*.md' -exec cp {} "$BRON/docs/" \;
cp seed/README.md "$BRON/seed/README.md"
cp voorbeelden/leverancier/README.md voorbeelden/leverancier/sim-leverancier.js "$BRON/voorbeelden/leverancier/"

# Huisstijl (Afsprakenstelsel iWlz): css, beeldmerk, banner, favicon, scripts.
# De templates in site-stijl/overrides/ leest mkdocs zelf (theme.custom_dir).
cp -R site-stijl/css site-stijl/assets "$BRON/"

# Links naar de specificaties-map: die staat niet op de site.
for f in "$BRON/index.md" "$BRON"/docs/*.md; do
  sed -i.bak -E "s#\]\((\.\./)?iwlz-specs/?\)#](${GITHUB}/iwlz-specs)#g" "$f" && rm "$f.bak"
done

# Pagina met de broncode van het voorbeeldscript.
{
  echo '# Het script'
  echo
  echo 'Dit is `sim-leverancier.js`. Het is zelfstandig: alleen Node.js 18 of nieuwer is nodig.'
  echo 'Kopieer de code met de knop rechtsboven, of [download het bestand](sim-leverancier.js).'
  echo 'Hoe je het gebruikt, staat bij [Voorbeeld-leverancier](README.md).'
  echo
  echo '```js'
  cat voorbeelden/leverancier/sim-leverancier.js
  echo '```'
} > "$BRON/voorbeelden/leverancier/script.md"

echo "Sitebron klaar in $BRON/"
