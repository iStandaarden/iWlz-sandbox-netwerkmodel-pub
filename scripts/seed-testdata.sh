#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════
# seed-testdata.sh — testdata laden in de draaiende sandbox
# ───────────────────────────────────────────────────────────────────
# Laadt twee sets fictieve cliënten:
#   • basisset: 7 cliënten (BSN 999990019 e.v.) in IR, BR, LR en de
#     lokale database van het zorgaanbieder-portaal;
#   • casuïstiek: de 18 cliënten / 30 casussen van het developer-portaal
#     (seed/testdata/casuistiek/, gegenereerd uit de portaal-fixtures)
#     in IR, BR en LR.
# Zie seed/README.md voor de cliënten en hun scenario's.
#
# Gebruik (vanuit de repo-root, met `docker compose up -d` actief):
#   scripts/seed-testdata.sh            # verwijderen + opnieuw laden
#   scripts/seed-testdata.sh --reset    # alleen verwijderen
#
# Per database draait alles in één transactie: bij een fout wordt die
# database teruggerold en stopt het script. Herhaald draaien is veilig;
# alleen rijen van de testcliënten worden verwijderd.
#
# Let op: de data gaat rechtstreeks in de databases. Er worden geen
# notificaties verstuurd en er gaat geen verkeer via de PEP.
# ═══════════════════════════════════════════════════════════════════

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SEED_DIR="$ROOT/seed/testdata"

MODE="seed"
case "${1:-}" in
  "")        ;;
  --reset)   MODE="reset" ;;
  -h|--help) sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
  *)         echo "Onbekende optie: $1 (gebruik --reset of --help)" >&2; exit 2 ;;
esac

# Volgorde: bronregisters eerst, dan de portaal-databases.
# Formaat: <bestandsnaam>:<compose-service>:<database>:<gebruiker>
DATABASES="
indicatieregister:db-indicatieregister:db_indicatieregister:${DB_IR_USER:-ir_user}
bemiddelingsregister:db-bemiddelingsregister:db_bemiddelingsregister:${DB_BR_USER:-br_user}
leveringsregister:db-leveringsregister:db_leveringsregister:${DB_LR_USER:-lr_user}
zorgaanbieder:db-zorgaanbieder:db_zorgaanbieder:${DB_ZA_USER:-za_user}
"

cd "$ROOT"

# Eén vaststellingMoment voor alle databases, in milliseconden (zoals de
# GraphQL-DateTime en de test-wizard het teruggeven). Met now() krijgt elke
# database een ander tijdstip in microseconden, en dan matcht een
# `vaststellingMoment: { eq: ... }`-filter nooit.
SEED_MOMENT="$(date -u +%Y-%m-%dT%H:%M:%S).000Z"

# Einddatum van de historische cliënt (basisset, cliënt 6): de laatste dag
# van de vorige maand. Een vaste datum valt na verloop van tijd buiten de
# inzagetermijn van de zorgaanbieder (BRA0002, BRA0004, BRA0005).
# Eerst de macOS-variant van date, anders die van Linux.
SEED_EINDDATUM="$(date -u -v1d -v-1d +%Y-%m-%d 2>/dev/null \
  || date -u -d "$(date -u +%Y-%m-01) -1 day" +%Y-%m-%d)"

for entry in $DATABASES; do
  IFS=: read -r naam service database gebruiker <<< "$entry"

  if [ -z "$(docker compose ps -q --status running "$service" 2>/dev/null)" ]; then
    echo "✗ $service draait niet. Start eerst de stack: docker compose up -d" >&2
    exit 1
  fi

  # Eerst beide resets, dan beide seeds. De casuïstiek bestaat alleen
  # voor de registers (IR, BR, LR).
  sets=("$SEED_DIR")
  [ -f "$SEED_DIR/casuistiek/$naam.reset.sql" ] && sets+=("$SEED_DIR/casuistiek")
  bestanden=()
  for d in "${sets[@]}"; do bestanden+=("$d/$naam.reset.sql"); done
  if [ "$MODE" = "seed" ]; then
    for d in "${sets[@]}"; do bestanden+=("$d/$naam.seed.sql"); done
  fi

  if cat "${bestanden[@]}" | docker compose exec -T "$service" \
       psql -q -X -v ON_ERROR_STOP=1 -v seed_moment="$SEED_MOMENT" -v seed_einddatum="$SEED_EINDDATUM" --single-transaction -U "$gebruiker" -d "$database" >/dev/null; then
    echo "✓ $naam ($MODE)"
  else
    echo "✗ $naam: fout bij laden, deze database is teruggerold." >&2
    exit 1
  fi
done

if [ "$MODE" = "seed" ]; then
  echo
  echo "Testdata geladen. Test-wizard: node services/developer-portaal/src/test-wizard/cli.js"
fi
