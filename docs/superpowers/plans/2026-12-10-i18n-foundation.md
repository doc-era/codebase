# i18n Foundation (PR 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lay the multilingual foundation (pt-BR + en) across packages, API, web and portal so later PRs only extract strings area by area.

**Architecture:** A new build-free workspace package `@doc-era/i18n` holds JSON catalogs (ICU format) plus a tiny CommonJS runtime and hand-written `.d.ts`; the API translates errors, validation, emails and notifications with it; web and portal use next-intl without locale routing (locale from a `NEXT_LOCALE` cookie). CI checks keep catalogs in parity and every key used.

**Tech Stack:** next-intl, intl-messageformat, @formatjs/icu-messageformat-parser, Handlebars, class-validator, eslint-plugin-i18next, node:test.

**Spec:** `docs/superpowers/specs/2026-12-10-i18n-foundation-design.md`

## Global Constraints

- Supported locales exactly `pt-BR` and `en`; default/fallback `pt-BR`. Adding a locale = adding a `messages/<locale>/` folder + one entry in `locales`.
- pt-BR catalog is the source of truth; every key exists in both locales with the same ICU arguments; no empty strings.
- Keys are always used **in full** (`t("settings.profile.language")`): never `useTranslations("ns")` with a partial key, never string concatenation. Dynamic keys go through a typed map of full literal keys. (This is what makes the unused-key scan possible.)
- No locale in URLs. Cookie name `NEXT_LOCALE` (web and portal; portal's is host-only).
- Error response shape keeps `message` (now translated) and adds `code`; existing `data.message` consumers must keep working.
- Migrations are new files in `apps/api/db/migrations/` (JS); never edit shipped ones. `src/database/schema-drift.spec.ts` must pass.
- All user-facing text added in this PR comes from catalogs (pt-BR + en); UI copy pt-BR first.
- Node 22; API specs via `createTestModuleBuilder` (never `AppModule`).
- The `@doc-era/i18n` package has **no build step** (CI runs `tsc --noEmit` right after install; the API Docker image runs it from source).

## Review Focus

1. `Accept-Language` with weights/region variants (`en-US,en;q=0.9`, `pt`, `pt-PT`, `*`, garbage) → resolves to the best supported locale, else `pt-BR`. Pinned in Task 1.
2. A validation failure today responds `message: "Bad Request Exception"` (the pipe's array is dropped by `AllExceptionsFilter`). After Task 4 the first translated validation message is `message`, all of them in `errors`. Pinned in Task 4.
3. Legacy `throw new NotFoundException('texto')` must respond exactly as before (same `message`, no `code`). Pinned in Task 4.
4. A notification created with a `messageKey` for a recipient whose language is `en` stores English `title`/`description`, and the web renders the key in the viewer's current locale; old rows without key render stored text. Pinned in Task 7.
5. An unsupported value for any language column (`'fr'`, `'pt'`) is rejected by DTO validation (400), never stored. Pinned in Task 5.

---

## File Structure

```
packages/i18n/
  package.json            name @doc-era/i18n, main index.js, types index.d.ts, scripts: test, check
  index.js / index.d.ts   locales, defaultLocale, isLocale, resolveLocale, negotiateAcceptLanguage, getMessages, namespaces; types Locale, Messages, MessageKey
  format.js / format.d.ts formatDate/formatNumber helpers on Intl (locale, timeZone)
  messages/{pt-BR,en}/{common,errors,validation,emails,notifications,permissionSets,settings}.json
  scripts/check-catalogs.mjs   parity + placeholders + unused keys
  test/*.test.mjs              node:test
apps/api/src/shared/i18n/  i18n.module.ts, i18n.service.ts, app.exception.ts, request-locale.ts, validation-exception.factory.ts
apps/web/src/i18n/         request.ts, locale-cookie.ts, date-locale.ts
apps/web/src/components/i18n/LanguageSelect.tsx, PublicLanguageSwitcher.tsx
apps/portal/src/i18n/      request.ts, locale-cookie.ts
apps/portal/src/components/language-menu.tsx
documentation/i18n.md
```

---

### Task 1: `@doc-era/i18n` package runtime

**Files:**
- Create: `packages/i18n/{package.json,index.js,index.d.ts,format.js,format.d.ts}`, `packages/i18n/messages/{pt-BR,en}/{common,errors,validation,emails,notifications,permissionSets,settings}.json` (start with `common.languages.pt-BR = "Português (Brasil)"`, `common.languages.en = "English"` in both; other namespaces `{}` until later tasks fill them)
- Modify: `apps/{api,web,portal}/package.json` (dependency `"@doc-era/i18n": "workspace:*"`), `dockerfiles/production.Dockerfile` (api-deps: `COPY packages/i18n ./packages/i18n` before `pnpm install`; it is source-only so nothing else changes)
- Test: `packages/i18n/test/locale.test.mjs`, `packages/i18n/test/format.test.mjs`

**Interfaces:**
- Produces (CommonJS, typed in `index.d.ts`):
  - `locales: readonly ['pt-BR','en']`, `type Locale = typeof locales[number]`, `defaultLocale: 'pt-BR'`
  - `namespaces: readonly string[]`
  - `isLocale(v: unknown): v is Locale`
  - `resolveLocale(...candidates: Array<string|null|undefined>): Locale` — first candidate that maps to a supported locale (exact, then language-only match: `pt`, `pt-PT` → `pt-BR`; `en-US` → `en`), else `defaultLocale`
  - `negotiateAcceptLanguage(header: string|null|undefined): Locale|null` — honours q-weights; null if nothing matches
  - `getMessages(locale: Locale): Messages` — `{ [namespace]: json }`, cached
  - `type Messages = { common: typeof import('./messages/pt-BR/common.json'); … }` and `type MessageKey` = all dotted leaf paths of `Messages` (recursive template literal type)
  - `format.js`: `formatDate(date: Date|string, locale: Locale, opts?: Intl.DateTimeFormatOptions & { timeZone?: string }): string`, `formatNumber(n: number, locale: Locale, opts?: Intl.NumberFormatOptions): string`

- [ ] **Step 1: Write failing tests** (`node --test`):
  - `resolveLocale('fr', 'en-US') === 'en'`; `resolveLocale('pt') === 'pt-BR'`; `resolveLocale(null, undefined) === 'pt-BR'`
  - `negotiateAcceptLanguage('fr;q=1, en;q=0.8, pt-BR;q=0.9') === 'pt-BR'`; `('en-US,en;q=0.9') === 'en'`; `('*') === null`; `('garbage;;q=x') === null`; `(undefined) === null`
  - `getMessages('en').common.languages.en === 'English'`
  - `formatDate('2026-12-10T15:00:00Z', 'pt-BR', { dateStyle: 'short', timeZone: 'America/Sao_Paulo' }) === '10/12/2026'`; same in `en` → `'12/10/26'`
- [ ] **Step 2:** `pnpm --filter @doc-era/i18n test` → FAIL (module missing)
- [ ] **Step 3:** Implement the package as above; `"test": "node --test test/"`.
- [ ] **Step 4:** `pnpm install && pnpm --filter @doc-era/i18n test` → PASS; `pnpm --filter api exec tsc --noEmit` still passes with `import { resolveLocale } from '@doc-era/i18n'` in a scratch check (remove after).
- [ ] **Step 5:** Commit `feat(i18n): add @doc-era/i18n catalogs package`

### Task 2: Catalog guarantees in CI

**Files:**
- Create: `packages/i18n/scripts/check-catalogs.mjs`, `packages/i18n/test/check-catalogs.test.mjs` (with fixture dirs under `test/fixtures/`)
- Modify: `packages/i18n/package.json` (`"check": "node scripts/check-catalogs.mjs"`), `.github/workflows/docker-build.yml` (after install, steps `pnpm --filter @doc-era/i18n test` and `pnpm --filter @doc-era/i18n check`)

**Interfaces:**
- Produces: `checkCatalogs({ messagesDir, sourceRoots }): { errors: string[] }` exported from the script; CLI exits 1 and prints errors. Default `sourceRoots`: `apps/web/src`, `apps/portal/src`, `apps/api/src` (`.ts`, `.tsx`, `.hbs`).

Checks: (1) same key set per namespace in every locale; (2) no empty string; (3) ICU argument names equal across locales (parse with `@formatjs/icu-messageformat-parser`, collect argument names incl. plural/select); (4) every leaf key appears as a full quoted literal (`"a.b.c"`, `'a.b.c'`, `` `a.b.c` ``) somewhere in `sourceRoots`. A leaf also counts as used when an ancestor path of at least two segments appears as a full literal: this covers notification keys (`notifications.datesSuggested` is stored, `.title`/`.description` are appended) and `common.languages.<locale>` (rendered from `locales`). Fixture test for this case too.

- [ ] **Step 1: Failing tests** using fixtures: missing key in `en` → error mentions `en` and the key; `{name}` vs `{nome}` → placeholder error; `""` → empty error; key never referenced in fixture source → unused error; a clean fixture → `errors: []`.
- [ ] **Step 2:** run → FAIL
- [ ] **Step 3:** implement
- [ ] **Step 4:** tests PASS; `pnpm --filter @doc-era/i18n check` on the real repo passes (only keys used so far).
- [ ] **Step 5:** Commit `feat(i18n): CI checks for catalog parity and unused keys`

### Task 3: API `I18nService` and request locale

**Files:**
- Create: `apps/api/src/shared/i18n/{i18n.module.ts,i18n.service.ts,request-locale.ts}`, spec `i18n.service.spec.ts`
- Modify: `apps/api/src/app.module.ts` (import global `I18nModule`), `apps/api/tests/utils/createTestModule.ts` (include `I18nModule`)

**Interfaces:**
- Produces:
  - `I18nService.t(locale: Locale, key: MessageKey, params?: Record<string, unknown>): string` — `intl-messageformat`, compiled-format cache per `locale+key`; missing key → returns the key and logs a warning (never throws)
  - `I18nService.has(key: string): key is MessageKey`
  - `requestLocale(req: { headers: Record<string, any> }): Locale` = `resolveLocale(negotiateAcceptLanguage(req.headers['accept-language']))`
  - `I18nService.localeForUser(userId: string): Promise<Locale>`, `localeForOrganization(orgId: string): Promise<Locale>`, `localeForCustomer(customerId: string): Promise<Locale>` (customer.language ?? org default), `localeForSigner(signerId: string): Promise<Locale>` (signer.language ?? org default) — these use the columns from Task 5; write them in Task 5.

- [ ] **Step 1: Failing spec**: `t('en','common.languages.en') === 'English'`; ICU plural key (add `common.count.items` = `{count, plural, one {# item} other {# itens}}` / en `{# item}/{# items}`) with `{count: 2}` → `'2 itens'` / `'2 items'`; unknown key returns the key; `requestLocale({headers:{'accept-language':'en-GB'}}) === 'en'`, no header → `'pt-BR'`.
- [ ] **Step 2–4:** fail → implement → pass (`cd apps/api && pnpm test src/shared/i18n`)
- [ ] **Step 5:** Commit `feat(api): I18nService and request locale`

### Task 4: Translated errors and validation messages

**Files:**
- Create: `apps/api/src/shared/i18n/app.exception.ts`, `apps/api/src/shared/i18n/validation-exception.factory.ts`, specs for both + `apps/api/src/shared/filters/all-exceptions.filter.spec.ts` (extend if it exists)
- Modify: `apps/api/src/shared/filters/all-exceptions.filter.ts`, `apps/api/src/main.ts` (ValidationPipe `exceptionFactory`), `packages/i18n/messages/*/{errors,validation}.json`

**Interfaces:**
- Produces:
  - `class AppException extends HttpException { constructor(status: HttpStatus, code: MessageKey, params?: Record<string, unknown>) }` with `readonly code`, `readonly params`; its plain `message` is the pt-BR text (for logs/Sentry).
  - `validationExceptionFactory(errors: ValidationError[]): BadRequestException` producing body `{ validation: Array<{ property: string; key: string; params: Record<string, unknown> }> }`. A constraint message that `I18nService.has()` is used as key with params `{ property, ...constraint args }`; any other message passes through as literal text.
  - Filter response: `{ statusCode, code?, message, errors?, timestamp, path, requestId }`. `AppException` → `code` = key, `message` = `t(requestLocale(req), code, params)`. Validation → `message` = first translated message, `errors` = all. Any other HttpException → unchanged (`message` as today, no `code`).
- Catalog: `validation.invalidLanguage` ("Idioma não suportado" / "Unsupported language"), `validation.invalidTimeZone`, `errors.common.notFound` (used by Task 5).

- [ ] **Step 1: Failing filter specs** (call `filter.catch` with a mocked `ArgumentsHost`):
  - `AppException(404,'errors.common.notFound')` + `accept-language: en` → `{ code:'errors.common.notFound', message:<en text> }`; same with no header → pt-BR text
  - `new NotFoundException('Cliente não encontrado')` → `message:'Cliente não encontrado'`, no `code` key
  - validation factory with two constraints (one key, one literal) + `en` → `message` = translated first, `errors` length 2, literal kept verbatim (today this case yields `"Bad Request Exception"`)
- [ ] **Step 2–4:** fail → implement → pass
- [ ] **Step 5:** Commit `feat(api): translated error and validation responses`

### Task 5: Locale columns, models and settings endpoints

**Files:**
- Create: `apps/api/db/migrations/20261215100000-i18n-foundation.js`
- Modify models: `user.model.ts` (`language` NOT NULL default `'pt-BR'`), `organization.model.ts` (`defaultLanguage` → `default_language` VARCHAR(5) NOT NULL default `'pt-BR'`; `timezone` VARCHAR(50) NOT NULL default `'America/Sao_Paulo'`), `customer.model.ts` (`language` VARCHAR(5) NULL), `signature-request-signer.model.ts` (`language` VARCHAR(5) NULL), `notification.model.ts` (`messageKey` STRING NULL → `message_key`, `messageParams` JSONB NULL → `message_params`), `organization-permission-set.model.ts` (`systemKey` VARCHAR(30) NULL → `system_key`)
- Modify endpoints/DTOs: `users/modules/auth/dtos/update-profile.dto.ts` + `profile.useCase.ts` + `update-profile.useCase.ts` (read/write `language`); `register.useCase.ts` + `register.controller.ts` (store `requestLocale(req)` as `language`); `organizations/dto/update-organization.dto.ts` + its use case + org GET response (`defaultLanguage`, `timezone`); customers create/update DTOs and response (`language`, nullable); portal `GET context` adds `defaultLanguage`; portal `GET auth/me` adds `language` (= customer.language ?? org default); new `PATCH /portal/auth/me/language` `{ language: Locale }` (PortalAuthGuard, `@PortalRoute()` like its neighbours, scoped by session `customerId` + `organizationId`)
- Modify: `I18nService` — add the four `localeFor*` methods (Task 3 interface)
- Tests: specs next to each touched use case; `schema-drift.spec.ts` passes

Migration: `users.language` → `UPDATE users SET language='pt-BR'`, set NOT NULL + default `'pt-BR'`; add the columns above; CHECK constraints `IN ('pt-BR','en')` on all language columns; backfill `organization_permission_sets.system_key` by name: `Proprietário|Owner→owner`, `Administrador|Admin→admin`, `Visualizador→viewer`, `Editor→editor`, `Member→member`. `down` reverses (users default back to `'en'`, nullable).

DTO validation: `@IsIn(locales, { message: 'validation.invalidLanguage' })`; timezone `@IsTimeZone({ message: 'validation.invalidTimeZone' })`.

- [ ] **Step 1: Failing specs**: update-profile with `language:'en'` persists and profile returns it; `language:'fr'` and `'pt'` → 400 through ValidationPipe (Review Focus 5); register with `accept-language: en` stores `'en'`; update org `defaultLanguage:'en'`, `timezone:'Europe/Lisbon'` persists, `timezone:'Mars/Base'` → 400; portal me returns org default when customer.language null and customer's own when set; portal PATCH language from another org's session cannot touch a customer outside it; `localeForSigner` falls back to org default.
- [ ] **Step 2–4:** fail → write migration + models + code → pass (`pnpm test` for the touched specs + `src/database/schema-drift.spec.ts`)
- [ ] **Step 5:** Commit `feat(api): language and time zone settings`

### Task 6: Localized emails (infrastructure + base layout)

**Files:**
- Modify: `apps/api/src/modules/email/{template-cache.ts,buildTemplates.useCase.ts,buildHtmlTemplate.useCase.ts,buildTextTemplate.useCase.ts,types.ts}`, `templates/base.hbs` (its fixed texts → `{{t "emails.base.…"}}`), `packages/i18n/messages/*/emails.json`
- Test: `apps/api/src/modules/email/buildTemplates.useCase.spec.ts`

**Interfaces:**
- Consumes: `I18nService.t`
- Produces: `BuildTemplatesUseCase.execute({ templateName, data, locale?: Locale })` (default `'pt-BR'`, so the 18 existing email use cases keep working untouched until their area PR); Handlebars helper `{{t "key" name=value}}` registered once, reading the locale from `@root.__locale`; `SendEmailParams` gains optional `locale?: Locale`.

- [ ] **Step 1: Failing spec**: building `signature-invitation` with `locale:'en'` → html contains the English base footer text and not the Portuguese one; without locale → Portuguese; `{{t}}` with a param interpolates it.
- [ ] **Step 2–4:** fail → implement → pass (also run the existing `src/modules/email` specs)
- [ ] **Step 5:** Commit `feat(api): locale-aware email templates`

### Task 7: Translatable notifications and default permission sets

**Files:**
- Modify: `notifications/useCases/create-notification.useCase.ts` (+spec), `notify-comment-mention.useCase.ts`, `notify-comment-reply.useCase.ts`, `notify-dates-suggested.useCase.ts`, `notify-document-uploaded.useCase.ts`, `documents/useCases/date-notifications/create-date-notification.useCase.ts`, notification list/get responses (include `messageKey`, `messageParams`), `initialize-organization-permission-sets.useCase.ts` (set `systemKey`), permission-set list response (`systemKey`), `packages/i18n/messages/*/{notifications,permissionSets}.json`
- Web: the notification item component(s) under `apps/web/src/components/notifications/` and the permission-set name render in `apps/web/src/components/settings/PermissionsSettings.tsx` (+ any other place showing set names) — done in Task 8 after next-intl exists; list them there.

**Interfaces:**
- Produces: `CreateNotificationUseCase` params gain `messageKey?: MessageKey; messageParams?: Record<string, unknown>`. When `messageKey` is given, `title`/`description` become optional and are computed as `t(recipientLocale, `${messageKey}.title`, params)` / `.description` where `recipientLocale = localeForUser(targetMember.userId)`; both key and params are stored. Notification keys live at `notifications.<name>.{title,description}`; hand-made plurals become ICU plurals.
- Produces: permission-set responses `systemKey: 'owner'|'admin'|'viewer'|'editor'|'member'|null`; catalog `permissionSets.owner` … `permissionSets.member`.

- [ ] **Step 1: Failing specs**: notify-dates-suggested for an `en` recipient with 1 and 3 dates stores correct English singular/plural title and `messageKey`; same for pt-BR recipient in Portuguese (Review Focus 4, API half); create without key keeps given title/description; a new org's sets have `systemKey` set.
- [ ] **Step 2–4:** fail → implement → pass
- [ ] **Step 5:** Commit `feat(api): translatable notifications and default permission sets`

### Task 8: Web next-intl wiring, date locale, settings UI

**Files:**
- Create: `apps/web/src/i18n/request.ts` (next-intl `getRequestConfig`: locale = `resolveLocale(cookie NEXT_LOCALE, negotiateAcceptLanguage(header))`, messages = `getMessages(locale)`), `apps/web/src/i18n/locale-cookie.ts` (`setLocaleCookie(locale: Locale): void`, 1-year, path `/`), `apps/web/src/i18n/date-locale.ts` (`useDateFnsLocale(): Locale` from date-fns — `ptBR`/`enUS` by `useLocale()`), `apps/web/src/global.d.ts` (next-intl `AppConfig` with `Messages` and `Locale` from `@doc-era/i18n`), `apps/web/src/components/i18n/LanguageSelect.tsx`, `apps/web/src/components/i18n/PublicLanguageSwitcher.tsx`
- Modify: `apps/web/next.config.ts` (`createNextIntlPlugin('./src/i18n/request.ts')` composed inside `withSentryConfig`), `apps/web/src/app/layout.tsx` (`<html lang={locale}>`, `NextIntlClientProvider`), `apps/web/src/lib/api-client.ts` (request interceptor sets `Accept-Language` to `document.documentElement.lang`), every file importing `ptBR` from `date-fns/locale` (~60; replace with `useDateFnsLocale()`, or pass the locale in from the caller in non-component helpers like `lib/baseUtils.ts`), `components/profile/ProfileModal.tsx` (LanguageSelect; on save `setLocaleCookie` + `router.refresh()`), login success handler + profile query (sync cookie with `profile.language` when they differ, then refresh), `components/settings/GeneralSettings.tsx` (default language + time zone select from `Intl.supportedValuesOf('timeZone')`), the customer create/edit form (language select with "Padrão da organização" = null), auth pages layout (`PublicLanguageSwitcher`), notification item (render `t(`${messageKey}.title`, messageParams)` when `messageKey` present, else stored text), permission-set name display (`systemKey ? t(permissionSetKeys[systemKey]) : name` with a typed full-key map), `packages/i18n/messages/*/settings.json`

- [ ] **Step 1:** `pnpm --filter web add next-intl date-fns` (date-fns already present) and wire; `pnpm --filter web exec tsc --noEmit` — a deliberate `t("settings.nope")` must fail type-check (try it, then remove).
- [ ] **Step 2:** Run the app (`run` skill / `pnpm dev`), log in: switching language in profile to English changes the new settings labels and `<html lang>` to `en` after refresh; a date in the documents list formats `Dec 10, 2026`-style; toggling back restores pt-BR; logged-out login page switcher works; GET requests carry `Accept-Language: en`. Trigger a validation error in profile (e.g. 1-char first name) and see the translated toast.
- [ ] **Step 3:** `pnpm --filter web lint`, `pnpm --filter web exec tsc --noEmit`, `pnpm --filter web build`, `pnpm --filter @doc-era/i18n check` → all pass
- [ ] **Step 4:** Commit `feat(web): next-intl, locale-aware dates and language settings`

### Task 9: Portal next-intl wiring and language menu

**Files:**
- Create: `apps/portal/src/i18n/request.ts` (same as web), `apps/portal/src/i18n/locale-cookie.ts` (host-only cookie), `apps/portal/src/global.d.ts`, `apps/portal/src/components/language-menu.tsx`
- Modify: `apps/portal/next.config.ts`, `apps/portal/src/app/layout.tsx` (`lang`, provider; `metadata` title via `getTranslations`), `apps/portal/src/lib/api.ts` (`Accept-Language` interceptor), `apps/portal/src/lib/dates.ts` (take `locale` and `timeZone` params; keep `America/Sao_Paulo` as the default argument), `components/portal-header.tsx` (language menu → `PATCH /api/auth/me/language`, set cookie, refresh), `components/auth-shell.tsx` (on load, if no `NEXT_LOCALE` cookie, set it from `GET /api/context` `defaultLanguage` and refresh; after login, from `auth/me.language`)

- [ ] **Step 1:** wire; `pnpm --filter portal exec tsc --noEmit`, `lint`, `build` pass
- [ ] **Step 2:** Run portal locally against an org with `defaultLanguage='en'`: first visit lands in English; header switch to Português persists across logout/login (stored on customer)
- [ ] **Step 3:** Commit `feat(portal): next-intl and customer language`

### Task 10: Hardcoded-text lint rule and docs

**Files:**
- Modify: `apps/web/eslint.config.mjs`, `apps/portal/eslint.config.mjs` (`eslint-plugin-i18next` `no-literal-string`, mode `jsx-text-only` plus attributes `placeholder|title|aria-label|alt|label`, applied only to `files` listed in a `MIGRATED_I18N_DIRS` array at the top: initially `src/components/i18n/**`, `src/i18n/**`, portal `src/components/language-menu.tsx`)
- Create: `documentation/i18n.md` (how locale is resolved, adding keys, full-key rule, typed maps for dynamic keys, `AppException`, validation keys, email `{{t}}`, notification keys, adding a migrated dir to the lint list, the area order from the spec)
- Modify: `CLAUDE.md` (Frontend + Backend conventions: one line each pointing to `documentation/i18n.md`; replace "All user-facing text is in Portuguese (pt-BR)" with "All user-facing text comes from `@doc-era/i18n` catalogs (pt-BR source, en kept in parity)"), `documentation/frontend/components-and-structure.md` and `documentation/api/useCases.md` (errors → `AppException`)

- [ ] **Step 1:** Add a literal `<span>Olá</span>` in `LanguageSelect.tsx` → `pnpm --filter web lint` fails; remove → passes
- [ ] **Step 2:** Full verification: `pnpm --filter @doc-era/i18n test && pnpm --filter @doc-era/i18n check`, web + portal lint/tsc/build, `pnpm --filter api lint:ci`, `pnpm --filter api exec tsc --noEmit`, API specs touched in Tasks 3–7 + `schema-drift.spec.ts`; `docker compose build api` succeeds (package copied into the image)
- [ ] **Step 3:** Commit `docs: i18n conventions and lint guard`
