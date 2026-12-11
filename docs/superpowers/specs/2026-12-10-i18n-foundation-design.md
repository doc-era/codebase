# i18n foundation (pt-BR + English) — design

Date: 2026-12-10. Status: draft for approval.

## Why

Doc Era is pt-BR only today. The goal is to eventually sell to organizations
outside Brazil. This project makes the product multilingual, with English as the
second language. Country-specific rules (CPF/CNPJ, ICP-Brasil, BRL pricing,
tax data) are **not** in scope; they are a later "country" project. What we do
here must not block that: no hardcoded locale assumptions in formatting.

## Goals

- All user-facing text in web, portal and API (errors, validation messages,
  emails, PDF signature stamp/manifest) comes from translation catalogs, with
  pt-BR and en kept complete side by side.
- A person sees the right language without configuration, and can change it.
- Dates and numbers are formatted with the active locale (no hardcoded `ptBR`).
- CI fails when the catalogs drift (see "Guarantees").
- Migration is incremental: one area per PR, each PR extracts the strings
  **and** adds English, so English becomes usable area by area.

## Non-goals

- Locale in the URL (`/en/...`). App pages are behind login; SEO on public
  pages (landing, blog, terms, privacy) can get localized URLs later, when there
  is English marketing content. Blog posts themselves are not translated.
- Country-specific business rules, currency, tax ids, legal texts (terms/privacy
  translation is a legal task, not this project).
- Translating user-generated content (document names, folder names, tasks).
- Languages beyond pt-BR and en (but adding a third must be "add a JSON file").

## Anti-goals

- A half-migrated screen mixing languages in the same view for a long time:
  an area is migrated whole in its PR.
- Breaking the existing contract `error.response.data.message` that ~150 web
  files read for toasts.
- English that is visibly machine-ish in flows foreign users hit first
  (signing, portal, emails). Those get a human read in review.

## Approaches considered

1. **next-intl (web + portal) + shared `packages/i18n` catalogs + small API
   helper — chosen.** next-intl is App-Router-native (server and client
   components), keys are type-checked. One shared catalog lets API error codes
   and their messages live in one place.
2. i18next everywhere (react-i18next + nestjs-i18n). One library, but clunkier
   in App Router (separate server/client setups) and typed keys need extra config.
3. Lingui (source text as key). Easy migration, but its compiler plugin is
   friction with Next 15 and "missing translation" checks are weaker because any
   new sentence is valid by definition.

## Design

### Locale resolution

Supported locales: `pt-BR` (default/fallback), `en`.

| Who | Locale comes from |
|---|---|
| Logged-in user (web) | `users.language` (always set, see below) |
| Portal customer | `customers.language` if set; else organization's `default_language` |
| External signer | `signature_request_signers.language`, defaulting to the org's `default_language`; the sender can change it when sending, and a switcher on the signing page updates it (later reminders/emails follow it) |
| Other email recipients without an account | organization's `default_language` |
| Anonymous public pages (landing, login, sign-up, validate) | `NEXT_LOCALE` cookie (set by a switcher), else `Accept-Language`, else `pt-BR` |

Data changes (foundation migration):
- `users.language`: never null. Backfill all existing rows to `'pt-BR'` (nothing
  writes it today; the `'en'` default is a bug) and change the default to
  `'pt-BR'`. At sign-up / invitation acceptance it is set from the locale the
  person used on the page (cookie/browser). This way emails and async jobs
  always know a member's language without a browser. *(Builder-check call:
  avoids a "NULL = follow browser" state that async email can't resolve.)*
- `organizations.default_language` `VARCHAR(5) NOT NULL DEFAULT 'pt-BR'`,
  editable in organization settings.
- `organizations.timezone` `VARCHAR(50) NOT NULL DEFAULT 'America/Sao_Paulo'`
  (see Time zones).
- `customers.language` nullable (on `customers`, not `customer_accounts`, so
  staff can set it and it covers customers without a portal account; the portal
  profile edits the same field).
- `signature_request_signers.language` nullable (null = org default) — added in
  the foundation migration, used from PR 2.
- `notifications`: add `message_key` + `message_params` (JSONB), nullable
  (see Stored text).
- Default permission sets: add a nullable `system_key` (see Stored text).
- Values restricted to supported locales (DB check or validation).

UI: language selector in the user's profile settings, in organization settings
(default language + time zone), on the customer form and portal profile, and a
small switcher on public/auth pages and the signing page.

### Time zones

`America/Sao_Paulo` is hardcoded in the PDF stamp, signing services, portal
`lib/dates.ts` and some web dialogs. The shared formatting helpers take
`(locale, timeZone)` from day one. The foundation adds `organizations.timezone`
(default `America/Sao_Paulo`, so behaviour is unchanged); each area PR replaces
the hardcoded zone it touches with the org's zone (the user's own
`users.timezone` stays unused for now; per-user zones belong to the later
country project).

### Stored text (API writes finished pt-BR sentences to the DB)

- **Notifications:** new notifications store `message_key` + `message_params`
  and are rendered in the viewer's language by the web; the API keeps also
  writing `title`/`description` (in the recipient's language) as fallback.
  Existing rows have no key and keep showing their stored text. Hand-made
  plurals move to ICU plurals. Done in the foundation PR (notification creation
  is shared infrastructure).
- **Default permission sets/roles:** system-created sets get a `system_key`;
  while not renamed, the UI shows the translated name for that key; renaming
  clears `system_key` (it becomes user content). Backfill existing default sets
  by matching their seeded names.
- **Audit export / compliance report:** generated in the requesting user's
  language; done in the area PR that owns them (PR 6).

### `packages/i18n` (new workspace package `@doc-era/i18n`)

- `messages/pt-BR/<namespace>.json`, `messages/en/<namespace>.json`.
  Namespaces map to areas (`common`, `auth`, `documents`, `signing`, `portal`,
  `errors`, `validation`, `emails`, `pdf`, ...). pt-BR is the source of truth.
- ICU message format (plurals, interpolation) — what next-intl uses; the API
  helper uses the same format (`intl-messageformat`) so a message behaves
  identically everywhere.
- Exports: `locales`, `defaultLocale`, `isLocale()`, `resolveLocale(candidates)`,
  catalog loaders, and the TypeScript type of the pt-BR catalog (for typed keys).
- Formatting helpers for dates/numbers/currency built on `Intl`, taking a locale.

### Web and portal (next-intl, no locale routing)

- `i18n/request.ts` resolves locale per request (cookie/user preference/header)
  per the table above; `NextIntlClientProvider` in root layout; `<html lang>`
  set from the locale.
- For logged-in users the API's `/me` returns `language`; the web writes the
  `NEXT_LOCALE` cookie when it changes so server components resolve it without
  an API round-trip.
- Typed keys via next-intl's `AppConfig` augmentation with the pt-BR catalog type.
- Zod schemas: messages come from translations (schema factories taking `t`).
- `date-fns` `locale: ptBR` usages (≈60) replaced by a hook/helper that picks
  the date-fns locale from the active locale.

### API

- `I18nService` (in `SharedModule`): `t(locale, key, params)` over the shared
  catalogs, plus `localeForRequest(req)`, `localeForOrganization(orgId)`,
  `localeForUser(user)`.
- Request locale: authenticated user's `language`, else `Accept-Language`
  (web/portal axios send it, set to the active locale), else `pt-BR`.
- **Errors:** new `AppException(status, code, params?)` (codes are keys in the
  `errors` namespace, e.g. `errors.customer.notFound`). `AllExceptionsFilter`
  responds `{ statusCode, code, message, ... }` where `message` is translated to
  the request locale. Existing clients that read `data.message` keep working;
  clients may switch on `code`. Legacy `new XException('texto')` keeps working
  untranslated until its area is migrated.
- **Validation (class-validator):** replace per-DTO Portuguese `message:` with
  keys; the `ValidationPipe` exception factory translates them to the request
  locale (keeps the same response shape as today).
- **Emails:** templates use a `{{t "emails.signatureInvitation.title" name=...}}`
  Handlebars helper bound to the recipient's locale; subjects come from the
  catalog. The locale is chosen by the email use case per the resolution table
  (member → `users.language`; customer → `customers.language` or org default;
  signer → signer language or org default; anyone else → org default).
  Async (RabbitMQ) senders resolve the locale at send time, not at enqueue.
- **PDF signature page/stamp:** labels from the `pdf` namespace in the
  organization's default language (the document belongs to the org; a signed
  PDF must not change language per viewer). Date formatting uses that locale.
  Already-signed PDFs are not touched.

### Guarantees (the "no orphan keys" check)

Run in CI (`pnpm --filter @doc-era/i18n test`, wired into turbo `test`/lint):
1. **Parity:** every key in `pt-BR` exists in `en` and vice versa, per namespace;
   no empty strings.
2. **Placeholder parity:** the ICU arguments of a key are the same in both
   locales (`{name}` in pt-BR ⇒ `{name}` in en).
3. **Unknown keys:** typed keys make `tsc` fail in web/portal/API on a key that
   doesn't exist. Dynamic keys (e.g. built from enums) must go through a typed
   map, not string concatenation.
4. **Unused keys:** a script scans web/portal/API/templates for key usage and
   fails on catalog keys nobody references (Handlebars `{{t "..."}}` included).
5. **No new hardcoded text in migrated areas:** an ESLint rule
   (`no-literal-string`-style, JSX text and user-facing props) enabled per
   directory as each area is migrated; the list of migrated directories lives in
   the ESLint config.

### Migration order (one PR each)

1. Foundation: package, next-intl setup in web + portal, `I18nService`,
   `AppException` + filter, validation pipe, locale columns + settings UI,
   language switcher, the CI checks, date-fns locale helper, docs
   (`documentation/frontend/i18n.md`, update CLAUDE.md conventions).
2. Signing flow (external signer pages, signing emails, PDF stamp/manifest,
   validate page) — what a foreign signer sees first.
3. Portal (all of it, plus portal emails).
4. Auth + onboarding + public pages chrome (not legal texts/blog).
5. Documents / folders / trash / OCR.
6. Remaining org areas (customers, service flows, tasks, settings, billing UI, audit).
7. Admin area last (internal; may stay pt-BR-only if not worth it — decide then).

Each PR: extracts its area's strings in web/portal/API, adds English, turns on
the lint rule for those directories, migrates its exceptions/DTOs/emails.

## Left to the builder

- Exact namespace split, key naming style (suggest `area.screen.element`).
- How the unused-key scanner is implemented (regex vs. TS AST), as long as it
  covers dynamic-key maps and Handlebars.
- Which ESLint plugin implements the literal-string rule.
- Whether next-intl messages are loaded per namespace or whole catalog per request.
