#!/usr/bin/env bash
# Local HTTPS for the frontend and API, reachable from this machine and from
# phones on the same Wi-Fi (needed for identity validation, which uses the camera).
#
# Generates locally-trusted TLS certificates (via mkcert) used by:
#   - the API (apps/api/src/main.ts reads ./certificates/*.pem when ENABLE_HTTPS=true)
#   - the Caddy HTTPS proxy in docker-compose.yml (fronts the web app on :3000)
# and sets DEV_HOST in .env (the address the apps advertise: API URL, QR codes, emails).
#
# Usage: ./scripts/setup-local-https.sh [--force] [--host NAME]
#   --force      regenerate certificates even if they already cover every host
#   --host NAME  LAN address to use (default: this machine's LAN IP; a .local name
#                also works where the network allows mDNS, e.g. --host my-mac.local)
#   --localhost  set DEV_HOST=localhost (this machine only, no phone access)
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CERT_DIR="$ROOT_DIR/apps/api/certificates"
KEY_FILE="$CERT_DIR/private-key.pem"
CERT_FILE="$CERT_DIR/public-certificate.pem"
ENV_FILE="$ROOT_DIR/.env"

FORCE=false
DEV_HOST=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --force) FORCE=true ;;
    --host) DEV_HOST="$2"; shift ;;
    --localhost) DEV_HOST=localhost ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
  shift
done

# LAN IP of this machine. Default to it rather than the .local name: many routers
# (mesh Wi-Fi especially) block the mDNS traffic phones need to resolve .local.
LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}' || true)"
if [[ -z "$DEV_HOST" ]]; then
  [[ -n "$LAN_IP" ]] || { echo "❌ Couldn't detect the LAN IP; pass --host <ip>" >&2; exit 1; }
  DEV_HOST="$LAN_IP"
fi

# *.portal.localhost: client portal, one subdomain per organization slug
HOSTS=(localhost 127.0.0.1 ::1 api.docera.local web.docera.local portal.localhost '*.portal.localhost')
if [[ "$DEV_HOST" != localhost ]]; then HOSTS+=("$DEV_HOST"); fi
if [[ -n "$LAN_IP" && "$LAN_IP" != "$DEV_HOST" ]]; then HOSTS+=("$LAN_IP"); fi

# Only touch the OS and browser (NSS) trust stores. The Java store fails on
# machines with a JDK but no cacerts file, and Java doesn't need to trust these certs.
export TRUST_STORES="system,nss"

if ! command -v mkcert >/dev/null 2>&1; then
  if [[ "$(uname)" == "Darwin" ]] && command -v brew >/dev/null 2>&1; then
    echo "📦 Installing mkcert via Homebrew..."
    brew install mkcert nss
  else
    echo "❌ mkcert not found. Install it: https://github.com/FiloSottile/mkcert#installation" >&2
    exit 1
  fi
fi

echo "🔐 Installing the mkcert local CA into the trust store (may ask for your password)..."
mkcert -install

# Regenerate when forced, missing, or when the cert doesn't cover a host (e.g. new LAN IP)
missing_hosts() {
  local sans; sans="$(openssl x509 -in "$CERT_FILE" -noout -ext subjectAltName 2>/dev/null || true)"
  local h; for h in "${HOSTS[@]}"; do
    [[ "$h" == ::1 ]] && continue
    # Fixed-string match: names like *.portal.localhost contain regex characters
    grep -qF ",DNS:$h," <<<",$(tr -d ' \n' <<<"$sans" | sed -e 's/IPAddress:/DNS:/g' -e 's/^[^,]*:DNS:/DNS:/'),"|| echo "$h"
  done
}

if [[ -f "$KEY_FILE" && -f "$CERT_FILE" && "$FORCE" == false && -z "$(missing_hosts)" ]]; then
  echo "✅ Certificates already cover: ${HOSTS[*]}"
else
  mkdir -p "$CERT_DIR"
  echo "📜 Generating certificate for: ${HOSTS[*]}"
  mkcert -key-file "$KEY_FILE" -cert-file "$CERT_FILE" "${HOSTS[@]}"
  # Containers run as the non-root `node` user and must be able to read the key.
  # This is a local-only dev key (gitignored via *.pem).
  chmod 644 "$KEY_FILE" "$CERT_FILE"
fi

# DEV_HOST in .env (read by docker compose), keeping any other variables
touch "$ENV_FILE"
if grep -q '^DEV_HOST=' "$ENV_FILE"; then
  sed -i '' -e "s|^DEV_HOST=.*|DEV_HOST=$DEV_HOST|" "$ENV_FILE" 2>/dev/null \
    || sed -i -e "s|^DEV_HOST=.*|DEV_HOST=$DEV_HOST|" "$ENV_FILE"
else
  printf 'DEV_HOST=%s\n' "$DEV_HOST" >> "$ENV_FILE"
fi
echo "✅ DEV_HOST=$DEV_HOST written to .env"

CA_FILE="$(mkcert -CAROOT)/rootCA.pem"
# The portal container's server-side proxy calls the API over HTTPS and must trust
# this CA (NODE_EXTRA_CA_CERTS in docker-compose.yml). Public certificate only.
mkdir -p "$CERT_DIR"
cp "$CA_FILE" "$CERT_DIR/rootCA.pem"
chmod 644 "$CERT_DIR/rootCA.pem"
echo ""
echo "✅ Done. Apply it with: docker compose up -d"
echo "   Frontend:  https://$DEV_HOST:3000   (https://localhost:3000 also works)"
echo "   API:       https://$DEV_HOST:3030"
echo "   Portal:    https://<slug>.portal.localhost:3002"

if [[ "$DEV_HOST" != localhost ]]; then
  cat <<EOF

📱 Phone setup (once per phone; the phone must be on the same Wi-Fi):
   The phone has to trust the mkcert certificate authority:
     $CA_FILE
   iPhone:  AirDrop the file → Settings → "Profile Downloaded" → Install,
            then Settings → General → About → Certificate Trust Settings →
            turn on full trust for "mkcert …".
   Android: copy the file to the phone → Settings → Security → Encryption &
            credentials → Install a certificate → CA certificate.
   Then open https://$DEV_HOST:3000 on the phone.
   If the router gives this machine a new IP later, re-run this script and
   docker compose up -d (or reserve the IP for this machine in the router).
EOF
  if [[ "$(uname)" == "Darwin" ]]; then
    echo "   (Opening Finder at the CA file so you can AirDrop it.)"
    open -R "$CA_FILE" 2>/dev/null || true
  fi
fi
