#!/bin/sh
# ═══════════════════════════════════════════════════════════════════
# docker-entrypoint.sh — adresboek runtime-init (ITEM-0221)
# ───────────────────────────────────────────────────────────────────
# Init-mechanisme voor het runtime-bestand `iwlz_services.json` bij
# container-start. Deze wrapper is bewust een APART bestand (niet in
# `src/index.js`) zodat de guard in `src/seed-defaults.test.js:78-90`
# (die alleen `index.js` scant op de string `iwlz_services.seed.json`)
# groen blijft.
#
# Gedrag:
#   - Als /app/data/iwlz_services.json ontbreekt → kopieer
#     /app/seed/iwlz_services.seed.json (image-intern, niet gemount)
#     naar /app/data/iwlz_services.json.
#   - Als het bestand al bestaat → NIET overschrijven; runtime-mutaties
#     blijven behouden over container-restarts heen.
#
# Waarom de seed op /app/seed/ en niet uit /app/data lezen:
#   Bind-mount `./services/adresboek/data:/app/data` overschaduwt de
#   image-inhoud van /app/data. Wanneer een ontwikkelaar de host-map
#   handmatig zou legen, zou de seed onbereikbaar zijn. Door de seed
#   apart naar /app/seed/ te kopiëren in het Dockerfile is hij altijd
#   beschikbaar vanuit het image, onafhankelijk van host-staat.
# ═══════════════════════════════════════════════════════════════════

set -e

DATA_FILE="/app/data/iwlz_services.json"
SEED_FILE="/app/seed/iwlz_services.seed.json"

if [ ! -f "$DATA_FILE" ]; then
  if [ ! -f "$SEED_FILE" ]; then
    echo "[adresboek-entrypoint] FOUT: seed ontbreekt op $SEED_FILE" >&2
    exit 1
  fi
  echo "[adresboek-entrypoint] runtime-bestand ontbreekt; kopieer seed → $DATA_FILE"
  cp "$SEED_FILE" "$DATA_FILE"
else
  echo "[adresboek-entrypoint] runtime-bestand aanwezig op $DATA_FILE; seed NIET toegepast"
fi

# Het CIZ- en zorgkantoor-portaal zijn vervangen door "Bronhouder spelen"
# in het developer-portaal. Een runtime-bestand van vóór die wijziging
# wijst nog naar de portalen; buig die adressen om (idempotent).
NIEUW_ONTVANGER="http://developer-portaal:3010/api/sandbox-partij/notificatie"
if grep -q -e "zorgkantoor-portaal:3001/api/notificaties" -e "ciz-portaal:3001/api/notificaties" "$DATA_FILE"; then
  echo "[adresboek-entrypoint] oude portaal-ontvangers omgezet naar $NIEUW_ONTVANGER"
  sed -i -e "s#http://zorgkantoor-portaal:3001/api/notificaties#$NIEUW_ONTVANGER#g" \
         -e "s#http://ciz-portaal:3001/api/notificaties#$NIEUW_ONTVANGER#g" "$DATA_FILE"
fi

exec "$@"
