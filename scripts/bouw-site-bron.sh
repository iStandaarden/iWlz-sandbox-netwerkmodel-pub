#!/usr/bin/env bash
# Stelt de bron voor de documentatiesite samen in .site-bron/ (zie mkdocs.yml).
# - README.md wordt index.md; docs/, seed/README.md en voorbeelden/leverancier/
#   houden hun plek, zodat de relatieve links in de markdown blijven werken.
# - Links naar iwlz-specs/ (niet op de site) worden GitHub-links.
# - Links naar ../README.md worden links naar ../index.md.
# - De huisstijl uit site-stijl/ gaat mee.
# - Het voorbeeldscript staat er als download.
# - docs/modellen/ gaat ongewijzigd mee: losse HTML-pagina's, buiten het sjabloon.
# - Kaders (> [!IMPORTANT] e.d.) krijgen een Nederlandse titel.
# Gebruik: scripts/bouw-site-bron.sh && mkdocs serve   (of: mkdocs build)
set -euo pipefail
cd "$(dirname "$0")/.."

BRON=.site-bron
GITHUB=https://github.com/iStandaarden/iWlz-sandbox-netwerkmodel-pub/tree/main

rm -rf "$BRON"
mkdir -p "$BRON/docs" "$BRON/seed" "$BRON/voorbeelden/leverancier"

cp README.md "$BRON/index.md"
find docs -maxdepth 1 -name '*.md' -exec cp {} "$BRON/docs/" \;
cp -R docs/modellen "$BRON/docs/"
cp seed/README.md "$BRON/seed/README.md"
cp voorbeelden/leverancier/README.md voorbeelden/leverancier/sim-leverancier.js "$BRON/voorbeelden/leverancier/"

# Huisstijl (Afsprakenstelsel iWlz): css, beeldmerk, banner, favicon, scripts.
# De templates in site-stijl/overrides/ leest mkdocs zelf (theme.custom_dir).
cp -R site-stijl/css site-stijl/assets "$BRON/"

# Links naar de specificaties-map: die staat niet op de site.
for f in "$BRON/index.md" "$BRON"/docs/*.md; do
  sed -i.bak -E "s#\]\((\.\./)?iwlz-specs/?\)#](${GITHUB}/iwlz-specs)#g" "$f" && rm "$f.bak"
done

# README.md is op de site de startpagina.
for f in "$BRON"/docs/*.md; do
  sed -i.bak -E 's#\]\(\.\./README\.md#](../index.md#g' "$f" && rm "$f.bak"
done

# De link naar het ketenmodel wordt een knop. In de markdown zelf zou GitHub de
# notatie voor de knop als tekst tonen.
sed -i.bak -E 's#^(\[Open het ketenmodel\]\([^)]*\))$#\1{ .md-button .md-button--primary }#' \
  "$BRON/docs/KETENMODEL.md" && rm "$BRON/docs/KETENMODEL.md.bak"

# Kaders in GitHub-notatie krijgen op de site een Nederlandse titel. De extensie
# github-callouts kan dat niet, dus hier omgezet naar een admonition van MkDocs.
find "$BRON" -name '*.md' | while IFS= read -r f; do
  awk '
    BEGIN {
      titel["NOTE"] = "Opmerking"; titel["TIP"] = "Tip"; titel["IMPORTANT"] = "Belangrijk"
      titel["WARNING"] = "Waarschuwing"; titel["CAUTION"] = "Let op"
    }
    /^> *\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\] *$/ {
      soort = $0; gsub(/[^A-Z]/, "", soort)
      klasse = (soort == "CAUTION") ? "danger" : tolower(soort)
      print "!!! " klasse " \"" titel[soort] "\""; print ""
      kader = 1; next
    }
    kader && /^>/ { sub(/^> ?/, ""); print ($0 == "") ? "" : "    " $0; next }
    { kader = 0; print }
  ' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
done

echo "Sitebron klaar in $BRON/"
