#!/usr/bin/env bash
# Sets up the Doc Era product catalog in Stripe, ready for the admin product sync.
# Safe to re-run: existing objects are found and reused, changed prices are replaced.
#
# Stripe is the source of truth for products. The admin sync
# (POST /admin/stripe/products/sync) reads every active Stripe product that has
# metadata.slug and a default price:
#   - default price            -> products.stripe_price_id (flat monthly fee)
#   - tiered price on product  -> products.storage_metered_price_id (usage price:
#                                 storage GB, OCR pages, signed documents…)
#
# This script:
#   1. Creates the billing meters: org_storage_gb (last), ocr_pages_processed (sum),
#      documents_signed (count)
#   2. For each product in CATALOG below: creates/updates the Stripe product
#      (metadata.slug), its monthly default price and its tiered usage price
#   3. Optionally (--webhook-url) creates the webhook endpoint for hml/prd
#
# Afterwards, run the product sync in the admin (Produtos → sincronizar com o Stripe)
# to create/update the `products` table from Stripe.
#
# See documentation/STRIPE_SETUP.md for the full explanation.
#
# Usage:
#   ./scripts/setup-stripe.sh [options]
#
# Options:
#   --dry-run                     Only read from Stripe; print what would change
#   --storage-free-gb N           Storage included per month, GB         (default: 10)
#   --storage-price-cents N       Per extra GB, centavos                 (default: 100)
#   --ocr-free-pages N            OCR pages included per month           (default: 100)
#   --ocr-price-cents N           Per extra OCR page, centavos           (default: 10)
#   --signatures-free N           Signed documents included per month    (default: 10)
#   --signature-price-cents N     Per extra signed document, centavos    (default: 200)
#   --webhook-url URL             Create/update a webhook endpoint at URL (hml/prd)
#   --yes                         Don't ask for confirmation when using a live key
#   -h, --help                    Show this help
#
# Stripe key: $STRIPE_SECRET_KEY if set, otherwise the key of the running api.docera.local container.
set -euo pipefail

STRIPE_API_VERSION="2025-09-30.clover"
API_CONTAINER="api.docera.local"
WEBHOOK_EVENTS=(
  customer.subscription.created
  customer.subscription.updated
  customer.subscription.deleted
  customer.subscription.trial_will_end
  invoice.payment_succeeded
  invoice.payment_failed
)

DRY_RUN=false
STORAGE_FREE_GB=10
STORAGE_PRICE_CENTS=100
OCR_FREE_PAGES=100
OCR_PRICE_CENTS=10
SIGNATURES_FREE=10
SIGNATURE_PRICE_CENTS=200
WEBHOOK_URL=""
ASSUME_YES=false

usage() { sed -n '2,/^set -euo/p' "$0" | sed '$d' | sed 's/^# \{0,1\}//'; exit 0; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run) DRY_RUN=true ;;
    --storage-free-gb) STORAGE_FREE_GB="$2"; shift ;;
    --storage-price-cents) STORAGE_PRICE_CENTS="$2"; shift ;;
    --ocr-free-pages) OCR_FREE_PAGES="$2"; shift ;;
    --ocr-price-cents) OCR_PRICE_CENTS="$2"; shift ;;
    --signatures-free) SIGNATURES_FREE="$2"; shift ;;
    --signature-price-cents) SIGNATURE_PRICE_CENTS="$2"; shift ;;
    --webhook-url) WEBHOOK_URL="$2"; shift ;;
    --yes) ASSUME_YES=true ;;
    -h|--help) usage ;;
    *) echo "Unknown option: $1 (see --help)" >&2; exit 1 ;;
  esac
  shift
done

# ---------------------------------------------------------------------------
# Product catalog
#   slug | name | monthly price (centavos) | usage meter ("-" for none) |
#   included units | price per extra unit (centavos) | description
# ---------------------------------------------------------------------------
CATALOG=(
  "gestao-de-documentos|Gestão de documentos|5000|org_storage_gb|$STORAGE_FREE_GB|$STORAGE_PRICE_CENTS|Acesso completo ao sistema de gestão de documentos"
  "document-intelligence|Document Intelligence|0|ocr_pages_processed|$OCR_FREE_PAGES|$OCR_PRICE_CENTS|OCR automático, extração de texto, busca por conteúdo dentro dos documentos e identificação de datas importantes. Cobrança por página processada."
  "document-signer|Assinatura Digital|0|documents_signed|$SIGNATURES_FREE|$SIGNATURE_PRICE_CENTS|Sistema completo de assinatura digital de documentos com suporte a múltiplos signatários, fluxos sequenciais e paralelos, autenticação por email e senha (com suporte futuro para certificados ICP Brasil)."
  "document-workflows|Workflows de Aprovação|0|-|-|-|Sistema configurável de fluxos de aprovação para documentos com políticas baseadas em cargos organizacionais. Permite criar workflows sequenciais com aprovadores, prazos (SLA), delegação e histórico completo."
  "customer-management|Gestão de Clientes|3000|-|-|-|Sistema completo de gestão de clientes com campos dinâmicos e integração com documentos"
)

info() { echo "• $*"; }
ok()   { echo "  ✅ $*" >&2; }
plan() { echo "  📝 [dry-run] $*" >&2; }
warn() { echo "  ⚠️  $*" >&2; }
die()  { echo "❌ $*" >&2; exit 1; }

for bin in curl jq; do command -v "$bin" >/dev/null || die "'$bin' is required"; done

# ---------------------------------------------------------------------------
# Stripe API key
# ---------------------------------------------------------------------------
KEY="${STRIPE_SECRET_KEY:-}"
if [[ -z "$KEY" ]]; then
  KEY="$(docker exec "$API_CONTAINER" printenv STRIPE_SECRET_KEY 2>/dev/null || true)"
  [[ -n "$KEY" ]] || die "Set STRIPE_SECRET_KEY or start the $API_CONTAINER container"
  info "Using STRIPE_SECRET_KEY from the $API_CONTAINER container"
fi

case "$KEY" in
  sk_test_*|rk_test_*) MODE=test ;;
  sk_live_*|rk_live_*) MODE=live ;;
  *) die "STRIPE_SECRET_KEY doesn't look like a Stripe secret key" ;;
esac
if [[ "$MODE" == live ]]; then DASHBOARD_KEYS_URL="https://dashboard.stripe.com/apikeys"
else DASHBOARD_KEYS_URL="https://dashboard.stripe.com/test/apikeys"; fi
# Override to point at a mock server (e.g. stripe-mock) for testing
STRIPE_API_BASE="${STRIPE_API_BASE:-https://api.stripe.com}"

# stripe_api METHOD PATH [key=value ...]  -> prints JSON, fails on Stripe errors
stripe_api() {
  local method="$1" path="$2"; shift 2
  local args=(-sS -u "$KEY:" -H "Stripe-Version: $STRIPE_API_VERSION")
  if [[ "$method" == GET ]]; then args+=(-G); else args+=(-X "$method"); fi
  local kv; for kv in "$@"; do args+=(--data-urlencode "$kv"); done
  local out; out="$(curl "${args[@]}" "$STRIPE_API_BASE/v1/$path")"
  if [[ "$(jq -r '.error.message // empty' <<<"$out")" != "" ]]; then
    echo "$out" >&2; return 1
  fi
  echo "$out"
}

info "Checking Stripe key..."
ACCOUNT_JSON="$(stripe_api GET account 2>&1)" || {
  msg="$(jq -r '.error.message // empty' <<<"$ACCOUNT_JSON" 2>/dev/null)"
  die "Stripe rejected the key: ${msg:-$ACCOUNT_JSON}
   Create a new key at $DASHBOARD_KEYS_URL and run: STRIPE_SECRET_KEY=sk_... $0"
}
ACCOUNT_NAME="$(jq -r '.settings.dashboard.display_name // .business_profile.name // .id' <<<"$ACCOUNT_JSON")"
ok "Account: $ACCOUNT_NAME ($(jq -r .id <<<"$ACCOUNT_JSON")) · mode: $MODE"

if [[ "$MODE" == live && "$DRY_RUN" == false && "$ASSUME_YES" == false ]]; then
  read -r -p "  This will create LIVE Stripe objects. Type 'live' to continue: " answer
  [[ "$answer" == live ]] || die "Aborted"
fi

# ---------------------------------------------------------------------------
# 1. Meters (ids stored in METER_ID_<event_name>; bash 3.2 has no assoc arrays)
# ---------------------------------------------------------------------------
echo ""
info "Meters"
METERS_JSON="$(stripe_api GET billing/meters limit=100)"

ensure_meter() {
  local event_name="$1" formula="$2" display_name="$3" meter id status
  meter="$(jq -c --arg e "$event_name" '[.data[] | select(.event_name == $e)] | (map(select(.status == "active")) + .)[0] // empty' <<<"$METERS_JSON")"
  if [[ -n "$meter" ]]; then
    id="$(jq -r .id <<<"$meter")"; status="$(jq -r .status <<<"$meter")"
    if [[ "$(jq -r .default_aggregation.formula <<<"$meter")" != "$formula" ]]; then
      warn "$event_name exists ($id) with aggregation '$(jq -r .default_aggregation.formula <<<"$meter")', expected '$formula'. Aggregation can't be changed: deactivate it in the Dashboard and re-run."
    fi
    if [[ "$status" != active ]]; then
      if $DRY_RUN; then plan "reactivate meter $event_name ($id)"
      else stripe_api POST "billing/meters/$id/reactivate" >/dev/null; ok "$event_name reactivated ($id)"; fi
    else
      ok "$event_name exists ($id)"
    fi
  elif $DRY_RUN; then
    plan "create meter $event_name (aggregation: $formula)"; id="mtr_DRYRUN_$event_name"
  else
    id="$(stripe_api POST billing/meters \
      "display_name=$display_name" "event_name=$event_name" \
      "default_aggregation[formula]=$formula" | jq -r .id)"
    ok "$event_name created ($id)"
  fi
  printf -v "METER_ID_$event_name" '%s' "$id"
}

ensure_meter org_storage_gb      last  "Armazenamento (GB)"
ensure_meter ocr_pages_processed sum   "Páginas OCR"
ensure_meter documents_signed    count "Documentos assinados"

# ---------------------------------------------------------------------------
# 2. Products and prices
# ---------------------------------------------------------------------------
ALL_PRODUCTS_JSON="$(stripe_api GET products active=true limit=100)"

# ensure_product SLUG NAME DESCRIPTION -> prints the Stripe product id.
# Finds the product by metadata.slug, then by name (e.g. created by hand), else creates it.
ensure_product() {
  local slug="$1" name="$2" description="$3" existing id
  existing="$(jq -c --arg s "$slug" --arg n "$name" \
    '([.data[] | select(.metadata.slug == $s)] + [.data[] | select(.name == $n)])[0] // empty' <<<"$ALL_PRODUCTS_JSON")"
  if [[ -z "$existing" ]]; then
    if $DRY_RUN; then plan "create product $name (slug $slug)"; echo "prod_DRYRUN_$slug"; return; fi
    id="$(stripe_api POST products "name=$name" "description=$description" "metadata[slug]=$slug" | jq -r .id)"
    ok "product $name created ($id)"
    echo "$id"; return
  fi
  id="$(jq -r .id <<<"$existing")"
  if [[ "$(jq -r .name <<<"$existing")" != "$name" || "$(jq -r '.description // ""' <<<"$existing")" != "$description" \
        || "$(jq -r '.metadata.slug // ""' <<<"$existing")" != "$slug" ]]; then
    if $DRY_RUN; then plan "update product $name ($id): name/description/slug"
    else
      stripe_api POST "products/$id" "name=$name" "description=$description" "metadata[slug]=$slug" >/dev/null
      ok "product $name updated ($id)"
    fi
  else
    ok "product $name exists ($id)"
  fi
  echo "$id"
}

# ensure_price LOOKUP_KEY PRODUCT_ID SIGNATURE_JQ EXPECTED_SIGNATURE [create params...] -> prints the price id.
# Reuses the active price with LOOKUP_KEY if its signature matches, else adopts a
# matching active price on the product, else creates one (taking over the lookup
# key and archiving the previous price).
ensure_price() {
  local lookup_key="$1" product_id="$2" sig_jq="$3" expected="$4"; shift 4
  local existing current_id="" new_id match
  existing="$(stripe_api GET prices "lookup_keys[]=$lookup_key" "active=true" "expand[]=data.tiers" | jq -c '.data[0] // empty')"
  if [[ -n "$existing" ]]; then
    current_id="$(jq -r .id <<<"$existing")"
    if [[ "$(jq -c "$sig_jq" <<<"$existing")" == "$expected" && "$(jq -r .product <<<"$existing")" == "$product_id" ]]; then
      ok "price $lookup_key exists ($current_id)"; echo "$current_id"; return
    fi
    warn "price $lookup_key changed; replacing $current_id"
  elif [[ "$product_id" != prod_DRYRUN_* ]]; then
    match="$(stripe_api GET prices "product=$product_id" "active=true" "limit=100" "expand[]=data.tiers" \
      | jq -r --argjson want "$expected" "[.data[] | select(($sig_jq) == \$want)][0].id // empty")"
    if [[ -n "$match" ]]; then
      if $DRY_RUN; then plan "reuse existing price $match as $lookup_key"
      else stripe_api POST "prices/$match" "lookup_key=$lookup_key" >/dev/null; ok "price $match already exists, tagged as $lookup_key"; fi
      echo "$match"; return
    fi
  fi
  if $DRY_RUN; then plan "create price $lookup_key"; echo "price_DRYRUN_$lookup_key"; return; fi
  new_id="$(stripe_api POST prices "product=$product_id" "lookup_key=$lookup_key" "transfer_lookup_key=true" "$@" | jq -r .id)"
  if [[ -n "$current_id" ]]; then stripe_api POST "prices/$current_id" "active=false" >/dev/null; fi
  ok "price $lookup_key created ($new_id)"
  echo "$new_id"
}

# The sync takes the first active tiered price of a product as its usage price,
# so archive any other tiered price left on the product.
archive_other_tiered_prices() {
  local product_id="$1" keep_id="$2" id
  [[ "$product_id" == prod_DRYRUN_* ]] && return 0
  for id in $(stripe_api GET prices "product=$product_id" "active=true" "limit=100" \
      | jq -r --arg k "$keep_id" '.data[] | select(.billing_scheme == "tiered" and .id != $k) | .id'); do
    if $DRY_RUN; then plan "archive extra tiered price $id"
    else stripe_api POST "prices/$id" "active=false" >/dev/null; ok "archived extra tiered price $id"; fi
  done
}

CATALOG_SLUGS=" "
for entry in "${CATALOG[@]}"; do
  IFS='|' read -r slug name monthly_cents meter free_units unit_cents description <<<"$entry"
  CATALOG_SLUGS+="$slug "
  key_base="docera_${slug//-/_}"

  echo ""
  if [[ "$meter" == - ]]; then
    info "$name: $monthly_cents centavos/month"
  else
    info "$name: $monthly_cents centavos/month + $meter ($free_units included, then $unit_cents centavos each)"
  fi

  product_id="$(ensure_product "$slug" "$name" "$description")"

  # Monthly flat price, set as the product's default price
  flat_id="$(ensure_price "${key_base}_monthly" "$product_id" \
    '{amount: .unit_amount, currency, interval: .recurring.interval, type: .recurring.usage_type}' \
    "$(jq -cn --argjson a "$monthly_cents" '{amount: $a, currency: "brl", interval: "month", type: "licensed"}')" \
    currency=brl "unit_amount=$monthly_cents" "recurring[interval]=month")"
  current_default="$(jq -r --arg id "$product_id" '[.data[] | select(.id == $id)][0].default_price // empty' <<<"$ALL_PRODUCTS_JSON")"
  if [[ "$current_default" != "$flat_id" ]]; then
    if $DRY_RUN; then plan "set default price of $name to $flat_id"
    else stripe_api POST "products/$product_id" "default_price=$flat_id" >/dev/null; ok "default price set"; fi
  fi

  # Tiered usage price (first tier free)
  if [[ "$meter" != - ]]; then
    meter_var="METER_ID_$meter"; meter_id="${!meter_var}"
    usage_id="$(ensure_price "${key_base}_usage" "$product_id" \
      '{meter: .recurring.meter, currency, tiers: [(.tiers // [])[] | [.up_to, .unit_amount]]}' \
      "$(jq -cn --arg m "$meter_id" --argjson free "$free_units" --argjson cents "$unit_cents" \
        '{meter: $m, currency: "brl", tiers: [[$free, 0], [null, $cents]]}')" \
      currency=brl \
      "recurring[interval]=month" "recurring[usage_type]=metered" "recurring[meter]=$meter_id" \
      billing_scheme=tiered tiers_mode=graduated \
      "tiers[0][up_to]=$free_units" "tiers[0][unit_amount]=0" \
      "tiers[1][up_to]=inf" "tiers[1][unit_amount]=$unit_cents")"
    archive_other_tiered_prices "$product_id" "$usage_id"
  fi
done

# Products not in the catalog are left alone; the sync skips them if they have no slug/default price
echo ""
jq -r '.data[] | "\(.id)\t\(.name)\t\(.metadata.slug // "")\t\(.default_price // "")"' <<<"$ALL_PRODUCTS_JSON" \
  | while IFS=$'\t' read -r id name slug default_price; do
      [[ "$CATALOG_SLUGS" == *" $slug "* ]] && continue
      if [[ -n "$slug" && -n "$default_price" ]]; then
        warn "Stripe product '$name' ($id, slug $slug) isn't in this script's catalog but WILL be synced into the database"
      else
        warn "Stripe product '$name' ($id) isn't in the catalog and is ignored by the sync. Archive it in the Dashboard if it's unused."
      fi
    done

# ---------------------------------------------------------------------------
# 3. Webhook
# ---------------------------------------------------------------------------
echo ""
info "Webhook"
if [[ -n "$WEBHOOK_URL" ]]; then
  existing="$(stripe_api GET webhook_endpoints limit=100 | jq -c --arg u "$WEBHOOK_URL" '[.data[] | select(.url == $u)][0] // empty')"
  event_args=(); for e in "${WEBHOOK_EVENTS[@]}"; do event_args+=("enabled_events[]=$e"); done
  if [[ -n "$existing" ]]; then
    id="$(jq -r .id <<<"$existing")"
    if $DRY_RUN; then plan "update events on webhook $id"
    else
      stripe_api POST "webhook_endpoints/$id" "${event_args[@]}" "disabled=false" >/dev/null
      ok "webhook $id exists, events updated"
      echo "     Its signing secret is only shown at creation: Dashboard → Webhooks → $id → Signing secret"
    fi
  elif $DRY_RUN; then plan "create webhook $WEBHOOK_URL"
  else
    created="$(stripe_api POST webhook_endpoints "url=$WEBHOOK_URL" "api_version=$STRIPE_API_VERSION" "${event_args[@]}")"
    ok "webhook created ($(jq -r .id <<<"$created"))"
    echo ""
    echo "  🔑 STRIPE_WEBHOOK_SECRET=$(jq -r .secret <<<"$created")"
    echo "     Shown only once. Store it in the environment's api secret (Secrets Manager) now."
  fi
else
  echo "  Local: forward events to the API with"
  echo "    STRIPE_API_KEY=\$(docker exec $API_CONTAINER printenv STRIPE_SECRET_KEY) stripe listen \\"
  echo "      --forward-to https://localhost:3030/stripe/webhook \\"
  echo "      --events $(IFS=,; echo "${WEBHOOK_EVENTS[*]}")"
  echo "  hml/prd: re-run with --webhook-url https://<domain>/api/stripe/webhook"
fi

echo ""
if $DRY_RUN; then echo "📝 Dry run finished, nothing was changed."; exit 0; fi
echo "🎉 Stripe setup complete ($MODE mode)."
echo "   Next: run the product sync in the admin (Produtos → sincronizar com o Stripe)"
echo "   so the products table picks up these prices."
