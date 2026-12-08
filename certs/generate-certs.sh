#!/usr/bin/env bash
# =============================================================
# iWlz sandbox — mTLS-testcertificaten genereren
#
# Alleen nodig voor het optionele mTLS-profiel:
#   certs/generate-certs.sh
#   docker compose --profile mtls up -d
#
# Maakt (in deze map):
#   ca.crt / ca.key           — test-CA die alle partijen vertrouwen
#   server.crt / server.key   — servercertificaat voor nginx-mtls
#                               (SAN: localhost, nginx-mtls, pep, 127.0.0.1)
#   clients/<partij>.crt/.key/.p12 — clientcertificaten (p12-wachtwoord: iwlz_demo)
#
# Bestaande certificaten worden niet overschreven; gebruik --force om
# alles opnieuw te maken. Werkt met de standaard bash van macOS (3.2).
# ALLEEN voor test: nooit zelf-gesigneerde certificaten in productie.
# =============================================================

set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
CLIENTS_DIR="$DIR/clients"
DAGEN=825

if [ "${1:-}" = "--force" ]; then
  rm -f "$DIR"/ca.crt "$DIR"/ca.key "$DIR"/ca.srl "$DIR"/server.crt "$DIR"/server.key
  rm -rf "$CLIENTS_DIR"
elif [ -f "$DIR/server.crt" ] && [ -f "$DIR/ca.crt" ]; then
  echo "Certificaten bestaan al in $DIR (gebruik --force om ze opnieuw te maken)."
  exit 0
fi

command -v openssl >/dev/null || { echo "openssl ontbreekt" >&2; exit 1; }
mkdir -p "$CLIENTS_DIR"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "1/3  Test-CA"
openssl genrsa -out "$DIR/ca.key" 4096 2>/dev/null
openssl req -new -x509 -days 3650 -key "$DIR/ca.key" -out "$DIR/ca.crt" \
  -subj "/C=NL/O=iWlz sandbox/CN=iWlz sandbox test-CA"

echo "2/3  Servercertificaat nginx-mtls"
openssl genrsa -out "$DIR/server.key" 2048 2>/dev/null
openssl req -new -key "$DIR/server.key" -out "$TMP/server.csr" \
  -subj "/C=NL/O=iWlz sandbox/CN=localhost"
cat > "$TMP/server.ext" <<EOF
subjectAltName = DNS:localhost, DNS:nginx-mtls, DNS:pep, IP:127.0.0.1
extendedKeyUsage = serverAuth
EOF
openssl x509 -req -days "$DAGEN" -in "$TMP/server.csr" \
  -CA "$DIR/ca.crt" -CAkey "$DIR/ca.key" -CAcreateserial \
  -out "$DIR/server.crt" -extfile "$TMP/server.ext" 2>/dev/null

echo "3/3  Clientcertificaten"
# naam|subject — testpartijen uit de seed-data (CIZ, ZK 5515, ZA 12345678)
for regel in \
  "ciz|/C=NL/O=CIZ/OU=KVK-62253778/CN=CIZ" \
  "zorgkantoor-5515|/C=NL/O=Zorgkantoor/OU=UZOVI-5515/CN=ZK-5515" \
  "zorgaanbieder-12345678|/C=NL/O=Zorgaanbieder/OU=AGB-12345678/CN=ZA-12345678"
do
  naam="${regel%%|*}"; subject="${regel#*|}"
  openssl genrsa -out "$CLIENTS_DIR/$naam.key" 2048 2>/dev/null
  openssl req -new -key "$CLIENTS_DIR/$naam.key" -out "$TMP/$naam.csr" -subj "$subject"
  echo "extendedKeyUsage = clientAuth" > "$TMP/client.ext"
  openssl x509 -req -days "$DAGEN" -in "$TMP/$naam.csr" \
    -CA "$DIR/ca.crt" -CAkey "$DIR/ca.key" -CAcreateserial \
    -out "$CLIENTS_DIR/$naam.crt" -extfile "$TMP/client.ext" 2>/dev/null
  openssl pkcs12 -export -in "$CLIENTS_DIR/$naam.crt" -inkey "$CLIENTS_DIR/$naam.key" \
    -certfile "$DIR/ca.crt" -out "$CLIENTS_DIR/$naam.p12" -passout pass:iwlz_demo
  echo "     $naam"
done

echo
echo "Klaar. Start de mTLS-proxy met: docker compose --profile mtls up -d"
echo "Test:  curl --cacert certs/ca.crt --cert certs/clients/zorgaanbieder-12345678.crt \\"
echo "         --key certs/clients/zorgaanbieder-12345678.key https://localhost/health"
