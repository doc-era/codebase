# Stripe Setup Guide

This guide covers everything needed to make billing work: what to create in the Stripe Dashboard, how to link it to the database, how to receive webhooks locally and in AWS, and how to test the whole flow.

> **TL;DR checklist**
>
> 1. Get API keys (test mode for local/hml, live mode for prd)
> 2. Run `pnpm setup:stripe`: it creates the meters, products and prices in Stripe (section 3)
> 3. In the admin, **sync products from Stripe**: this fills the `products` table
> 4. Create a **webhook endpoint** (or run `stripe listen` locally) and set `STRIPE_WEBHOOK_SECRET`
> 5. Set the env vars and restart the API and web apps
> 6. Test with card `4242 4242 4242 4242`

---

## 1. How billing works in Doc Era

```
Signup ──► local Subscription (status TRIAL, 30 days, no Stripe involved)
             │
             │ user clicks "Ativar assinatura" and enters a card
             ▼
Web (Stripe Elements) ── createPaymentMethod ──► POST /organizations/:orgId/subscription/activate
                                                   │
                                                   ▼
                                     API creates Stripe Customer (with CPF/CNPJ tax id)
                                     attaches the card, creates the Stripe Subscription:
                                       • each product's flat monthly price   (products.stripe_price_id)
                                       • each product's usage price, if any  (products.storage_metered_price_id)
                                       • trial_end = remaining local trial days
                                                   │
Stripe ── webhooks ──► POST /stripe/webhook ──► syncs status, periods and payments into the DB
                                                   ▲
Usage ── meter events ─────────────────────────────┘
   • storage GB         (daily job, event `org_storage_gb`)
   • OCR pages          (event `ocr_pages_processed`)
   • signed documents   (event `documents_signed`)
```

Relevant code:

| What | Where |
|---|---|
| Stripe client (API version pinned to `2025-09-30.clover`) | `apps/api/src/modules/organizations/modules/stripe/stripe.module.ts` |
| Activation / subscription creation | `.../stripe/useCases/createStripeSubscription.useCase.ts` |
| Adding/removing products on a subscription | `.../stripe/useCases/updateStripeSubscription.useCase.ts` |
| Product sync from Stripe (admin) | `apps/api/src/modules/admin/modules/stripe/useCases/syncProducts.useCase.ts` |
| Webhook handler | `.../stripe/controllers/webhook.controller.ts` |
| Meter events | `.../stripe/useCases/report-storage-to-stripe.useCase.ts`, `reportOcrToStripe.useCase.ts`, `reportDocumentSignedToStripe.useCase.ts` |
| Trial creation (30 days) | `apps/api/src/modules/organizations/modules/subscriptions/useCases/create-subscription.useCase.ts` |
| Frontend card forms | `apps/web/src/components/stripe/`, `apps/web/src/components/providers/StripeProvider.tsx` |

---

## 2. Environment variables

| Variable | App | Value | Notes |
|---|---|---|---|
| `STRIPE_SECRET_KEY` | API | `sk_test_…` / `sk_live_…` | **Required.** The API refuses to start without it. |
| `STRIPE_WEBHOOK_SECRET` | API | `whsec_…` | Required for webhooks. It is different for every endpoint and for every `stripe listen` session. |
| `STRIPE_PUBLISHABLE_KEY` | API | `pk_test_…` / `pk_live_…` | Read from the API secret in ECS. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Web | `pk_test_…` / `pk_live_…` | Read at **runtime** through `next-runtime-env`, so no rebuild is needed when it changes. |

The secret key, the publishable key and the products/prices **must all come from the same Stripe account and the same mode** (test or live). Mixing them causes `No such price` / `No such customer` errors.

Get the keys at **Dashboard → Developers → API keys**. Use the *Test mode* toggle for test keys.

---

## 3. Products, prices and meters

### 3.0 The model: Stripe is the source of truth

Products are defined **in Stripe** and copied into the `products` table by the admin sync (**admin → Produtos → sync with Stripe**, which calls `POST /admin/stripe/products/sync`). The sync reads every **active** Stripe product that has:

| In Stripe | Becomes in `products` |
|---|---|
| `metadata.slug` | `slug`: how the code finds the product (`document-intelligence`, `document-signer`…) |
| name / description | `name` / `description` |
| **default price** (flat, monthly) | `stripe_price_id` and `price` |
| a **tiered** (usage) price on the same product | `storage_metered_price_id` (despite the name, it holds that product's usage price: storage, OCR pages, signed documents…) |

Products without a slug or default price are skipped. When an organization subscribes to a product, it gets the product's monthly price **plus** its usage price. Usage prices are added or removed as products are added or removed (`updateStripeSubscription.useCase.ts`).

The catalog:

| `slug` | Product | Monthly | Usage price (meter) | Gates |
|---|---|---|---|---|
| `gestao-de-documentos` | Gestão de documentos | R$ 50,00 | Storage per GB (`org_storage_gb`) | Base product, added at signup |
| `document-intelligence` | Document Intelligence | R$ 0,00 | OCR per page (`ocr_pages_processed`) | OCR, content search, date extraction |
| `document-signer` | Assinatura Digital | R$ 0,00 | Per signed document (`documents_signed`) | Signatures |
| `document-workflows` | Workflows de Aprovação | R$ 0,00 | — | Approval workflows |
| `customer-management` | Gestão de Clientes | R$ 30,00 | — | Customers and service flows |

> ⚠️ The usage prices are **placeholders** until pricing is final: 10 GB free then R$ 1,00/GB, 100 pages free then R$ 0,10/page, 10 signed documents free then R$ 2,00 each. Change them with the script flags (below) and re-run.

The first tier of each usage price is the free allowance. The UI reads it as "included" (`StorageUsageCard`, `PagesProcessedCard`, plans page).

### 3.1 Automated: `scripts/setup-stripe.sh`

The script creates everything above in Stripe. It's safe to re-run: it finds and reuses existing meters, products (by slug, then by name) and prices (by lookup key, then by amount/tiers). It only replaces a price when its amount or tiers changed, archiving the old one.

```bash
pnpm setup:stripe --dry-run          # show what would change, touch nothing
pnpm setup:stripe                    # local: uses the api.docera.local container's key

# real pricing (all amounts in centavos)
pnpm setup:stripe \
  --storage-free-gb 10   --storage-price-cents 100 \
  --ocr-free-pages 100   --ocr-price-cents 10 \
  --signatures-free 10   --signature-price-cents 200

# hml / prd: pass the key and create the webhook endpoint
STRIPE_SECRET_KEY=sk_live_... ./scripts/setup-stripe.sh \
  --webhook-url https://www.docera.com.br/api/stripe/webhook
```

**Then run the product sync in the admin of that environment.** The script only touches Stripe; the sync writes the `products` table.

- **Monthly prices and product names/descriptions** live in the `CATALOG` array at the top of the script.
- **With `--webhook-url`**, the script prints the endpoint's `STRIPE_WEBHOOK_SECRET` **once**. Store it in Secrets Manager right away.
- **With a live key**, the script asks you to type `live` before changing anything (`--yes` skips the prompt).
- **Existing subscriptions** pick up new usage prices the next time products are added or removed on them. New subscriptions get them at activation.

The sections below explain what the script does, if you prefer the Dashboard.

### 3.2 Account settings (manual, Dashboard)

- **Settings → Business → Account details:** the account must be able to charge in **BRL**. All prices are in BRL.
- **Settings → Payment methods:** keep **Cards** enabled. Subscriptions are created with `payment_method_types: ['card']`.
- **Settings → Billing → Customer emails** (optional): enable receipts / failed payment emails. The app does not send its own emails for these yet (see `TODO`s in the webhook controller).

### 3.3 Meters

The API sends meter events with these exact event names. **The names must match exactly or Stripe rejects the event.**

| Event name | Sent when | Payload | Aggregation |
|---|---|---|---|
| `org_storage_gb` | Daily storage job (2 AM UTC) | `value` = total GB (integer) | **Last** (it's a running total, not an increment) |
| `ocr_pages_processed` | After OCR processing | `value` = pages processed | **Sum** |
| `documents_signed` | When a signed document is generated | *(no value)* | **Count** (the event has no `value` field) |

For all three, the customer mapping key is the default `stripe_customer_id` and the value key is the default `value`. A meter's aggregation can't be changed after it's created.

### 3.4 Products and prices (by hand)

For each product in the catalog:

1. **Product catalog → Add product**, with metadata `slug` = the slug from the table in 3.0.
2. Add a **recurring monthly flat price** in BRL (R$ 0,00 is fine) and make it the **default price**.
3. If the product has usage billing, add a second price: **usage-based → meter** (from 3.3), **graduated tiers**:
   - first tier: up to the free allowance at R$ 0,00
   - second tier: up to ∞ at the unit price

   Keep **only one** active tiered price per product: the sync picks the first one it finds.
4. Run the product sync in the admin.

### 3.5 Webhook endpoint (hml / prd)

**Dashboard → Developers → Webhooks → Add endpoint**

| Environment | Endpoint URL |
|---|---|
| hml | `https://hml.docera.com.br/api/stripe/webhook` |
| prd | `https://www.docera.com.br/api/stripe/webhook` |

The `/api` prefix comes from `ROUTE_PREFIX=/api` in the ECS task definition.

- **API version:** `2025-09-30.clover`, to match the version pinned in `stripe.module.ts`
- **Events to send:**
  - `customer.subscription.created`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  - `customer.subscription.trial_will_end`
  - `invoice.payment_succeeded`
  - `invoice.payment_failed`

After you create the endpoint, copy its **Signing secret** (`whsec_…`) into `STRIPE_WEBHOOK_SECRET` for that environment.

The handler verifies the signature against the **raw request body**. `rawBody: true` is already enabled in `apps/api/src/main.ts`. Don't remove it.

---

## 4. Local development

### 4.1 Docker compose

Stripe values are currently set inline in `docker-compose.yml` under `api.docera.local` (`STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`) and `web.docera.local` (`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`). Use **test-mode** keys only.

> ⚠️ These are committed to git. Test keys can't move real money, but anyone with repo access can use the `sk_test_` key against the test account. Consider moving them to an untracked `.env` file next to `docker-compose.yml` (compose loads it automatically and you'd reference `${STRIPE_SECRET_KEY}`) and rolling the key in the Dashboard.

### 4.2 Receive webhooks locally

Stripe can't reach `localhost`, so forward events with the CLI:

```bash
STRIPE_API_KEY=$(docker exec api.docera.local printenv STRIPE_SECRET_KEY) \
stripe listen \
  --forward-to https://localhost:3030/stripe/webhook \
  --events customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,customer.subscription.trial_will_end,invoice.payment_succeeded,invoice.payment_failed
```

- On startup it prints `Your webhook signing secret is whsec_…`. Put that value in `STRIPE_WEBHOOK_SECRET` and restart the API (`docker compose up -d api.docera.local`). The secret stays the same across runs with the same key, so usually you only do this once. Passing `STRIPE_API_KEY` uses the app's own key, so no `stripe login` is needed.
- The local API uses HTTPS with a mkcert certificate (see "HTTPS local" in the README). If the CLI complains about the certificate, add `--skip-verify`.
- Running the API with `pnpm dev` and no HTTPS? Use `http://localhost:3030/stripe/webhook` instead.

### 4.3 Local products

Run `pnpm setup:stripe`, then the product sync in the local admin. Without it, the plans page shows no Stripe prices and activation fails.

---

## 5. Deploying (hml / prd)

Stripe secrets live in AWS Secrets Manager. Terraform creates the secret with empty values and then **ignores changes** (`lifecycle.ignore_changes = [secret_string]`), so you fill them in manually:

| Environment | Secret | Keys to set |
|---|---|---|
| hml | `docera-hml-api-secrets` | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY` (test mode) |
| prd | `docera-prd-api-secrets` | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY` (live mode) |

> `STRIPE_PUBLISHABLE_KEY` is **not** in the secret Terraform creates (`terraform/modules/secrets/main.tf`), but the ECS task definition reads it from the secret. If the key is missing from the JSON, the API task fails to start, so add it manually.

Edit through the console (**Secrets Manager → secret → Retrieve secret value → Edit**) so you keep the other keys. Then force a new deployment of the API service so the tasks pick up the new values.

The web publishable key (`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`) is set in `terraform/environments/{hml,prd}/main.tf` and applied with `terraform apply`. Make sure prd uses a `pk_live_` key from the **same account** as the prd `sk_live_`.

### Go-live checklist (prd)

- [ ] Stripe account activated (business details, bank account) for live payments in BRL
- [ ] Final pricing decided (replace the placeholder usage prices)
- [ ] `setup-stripe.sh` run with the **live** key and `--webhook-url`
- [ ] Product sync run in the prd admin
- [ ] `docera-prd-api-secrets` has the live `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `STRIPE_PUBLISHABLE_KEY`
- [ ] API service redeployed
- [ ] One real activation tested end to end, then refunded/cancelled

---

## 6. Testing the full flow

1. Sign up and create an organization with a **valid CPF (11 digits) or CNPJ (14 digits)**. Stripe customers are created with that tax ID, and activation fails with *"Documento inválido"* otherwise.
2. Open the subscription page. It should list the products with prices from Stripe.
3. Activate using a [test card](https://docs.stripe.com/testing):

| Card | Result |
|---|---|
| `4242 4242 4242 4242` | Succeeds |
| `4000 0025 0000 3155` | Requires 3D Secure (the app handles it with `confirmCardPayment`) |
| `4000 0000 0000 9995` | Declined (insufficient funds) |

Use any future expiry date, any CVC and any postal code.

4. Check that:
   - **Dashboard → Customers** shows a new customer with the CPF/CNPJ tax ID
   - the subscription is `trialing` until the local trial ends (30 days after signup), then `active`
   - the `stripe listen` terminal shows `customer.subscription.created` → `[200]`
   - `SELECT status, payment_provider, provider_subscription_id FROM subscriptions;` shows the Stripe subscription ID

5. Simulate events:

```bash
stripe trigger invoice.payment_failed
stripe trigger customer.subscription.updated
```

Triggered events use fake customers, so the API logs a sync failure for them. That's expected; what matters is the `[200]` response.

6. **Test the end of the trial without waiting 30 days:** create a [test clock](https://docs.stripe.com/billing/testing/test-clocks) in the Dashboard, or shorten `trial_ends_at` in the `subscriptions` table before activating.

7. **Test meters:** after OCR or signing a document, check **Billing → Meters → (meter) → Events**. To run the storage report manually:

```bash
curl -X POST https://localhost:3030/scheduled-jobs/report-storage -H "x-cron-secret: $CRON_SECRET_KEY"
```

This needs `CRON_SECRET_KEY` set on the API. It isn't set in `docker-compose.yml` today.

---

## 7. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| API doesn't start: `STRIPE_SECRET_KEY is not configured` | Set the env var (or the key in Secrets Manager). |
| `Produto "X" não está sincronizado com o Stripe` | That product has no `stripe_price_id`. Run the setup script and the admin sync. |
| Plans page or usage card shows no tiers | The product has no usage price: `storage_metered_price_id` is empty, or its tiered price wasn't found by the sync. |
| Sync reports a product as skipped | The Stripe product has no `metadata.slug` or no default price. |
| OCR / content search never runs | The organization doesn't have the `document-intelligence` product on its subscription, or the product doesn't exist locally (run the sync). |
| `No such price: 'price_…'` | Price ID from the other mode/account. Check that `sk_test` vs `sk_live` matches the IDs in the database. |
| Webhook returns 400 `Invalid webhook signature` | Wrong `STRIPE_WEBHOOK_SECRET` (each endpoint and each `stripe listen` has its own), or something parsed the body before Nest (`rawBody` must stay enabled). |
| Webhook returns 400 `Missing stripe-signature header` | The request didn't come from Stripe, or a proxy is stripping headers. |
| `Documento inválido. Deve ser um CPF … ou CNPJ` | The organization's `document` isn't 11 or 14 digits. |
| Stripe: `Invalid value for br_cnpj` | Stripe validates tax ID format. Use a valid CNPJ (with correct check digits) in tests too. |
| Meter event errors: `No meter found` / not showing up | Meter `event_name` doesn't exactly match `org_storage_gb` / `ocr_pages_processed` / `documents_signed`, or the meter was created in the other mode. |
| `documents_signed` events rejected | The meter aggregation must be **Count**. The event has no `value`. |
| Status in the app never updates after paying | Webhooks aren't reaching the API. Check the endpoint's delivery log in the Dashboard (or the `stripe listen` output). |

---

## 8. Known gaps

- **Usage prices are placeholders** (section 3.0) until pricing is final.
- **No customer notifications** for `trial_will_end` and `invoice.payment_failed` (TODOs in `webhook.controller.ts`). Stripe's own customer emails (3.1) can fill the gap.
- **The sync reads up to 10 Stripe products and 10 prices per product** (Stripe's default page size in `syncProducts.useCase.ts`). Fine for the current catalog, but it needs pagination if the catalog grows.
