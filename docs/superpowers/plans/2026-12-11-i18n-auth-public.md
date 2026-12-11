# i18n Auth, Onboarding and Public Pages (PR 4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A visitor or new user can land, sign up, confirm their e-mail, log in, reset their password and accept an invitation entirely in pt-BR or English, and the auth e-mails arrive in their language.

**Architecture:** Same building blocks as the merged signing (#105) and portal (#109) PRs: `AppException` + `errors.*` keys, `{{t}}` e-mail templates with locale resolved at send time, next-intl with full keys in the web. Public pages have no locale in the URL: the `NEXT_LOCALE` cookie (switcher) → `Accept-Language` → pt-BR, as built in the foundation.

**Tech Stack:** NestJS, Handlebars, next-intl, zod, `@doc-era/i18n`.

**Spec:** `docs/superpowers/specs/2026-12-10-i18n-foundation-design.md` (Migration order item 4 "Auth + onboarding + public pages chrome (not legal texts/blog)"; Non-goals: locale in URL, legal texts, blog posts). Conventions and area status: `documentation/i18n.md`.

## Global Constraints

- Locales exactly `pt-BR` and `en`; pt-BR source of truth; every key in both catalogs with the same ICU args; no empty strings. `pnpm --filter @doc-era/i18n test && pnpm --filter @doc-era/i18n check` pass after every task.
- Keys used **in full**; no partial keys; no concatenation (plurals/fragments → ICU); enum/slug → label via typed `Record<…, MessageKey>` maps.
- Namespaces: web UI under a new `auth` namespace (auth pages, invitations, onboarding panel) and a new `public` namespace (landing, pricing, text-page chrome, not-found); API errors `errors.auth.*`, `errors.invitations.*`, `errors.common.*`; DTO messages `validation.auth.*` (reuse identical existing `validation.*` keys); e-mails `emails.auth.*`. Register new namespaces in `packages/i18n/index.js` + `index.d.ts`.
- API errors: `AppException(status, 'errors.…', params?)`, same HTTP status as today **except** `validate-token` plain `Error`s (500 today) become the 401 the route means — the one deliberate status fix. Response keeps `message`, adds `code`.
- **Existing pt-BR wording stays exactly as today** (except obvious slips, listed in the PR body). English natural, product-quality.
- **Out of scope (kept pt-only or later PRs):** legal bodies of `/terms` and `/privacy` (incl. "Última atualização"), blog posts and their metadata, SEO metadata (`app/layout.tsx` `metadata`, keywords, `structured-data.tsx`, `manifest.ts`) — crawlers get pt-BR; logged-in profile/settings toasts (`ProfileModal`, change-password/update-profile hooks); `app/admin/**` pages (they only reuse `AuthKit`); the `/dashboard` 404 for users with no organization (separate bug, reported to the user).
- Analytics labels must not change with the language: tracking ids are separate constants from the visible label.
- Currency stays BRL; numbers/prices are formatted with the active locale.
- Node 22; API specs via `createTestModuleBuilder` (never `AppModule`); `MockEmailModule` when code sends e-mail. Memory is tight: one heavy command at a time; no dev servers/browsers; `pnpm --filter web build` once per web task.

## Review Focus

1. Login of a user whose e-mail isn't confirmed shows the "confirm your e-mail" notice in both languages — today the web detects it by matching the pt text `"confirme seu email"`; it must switch to the error `code`. Pinned in Tasks 1 and 3.
2. Someone who signs up with the site in English gets the confirmation e-mail in English, and later password-reset e-mails follow their saved language even when requested from a pt browser. Pinned in Task 2.
3. An invitation e-mail to an address that already has an account uses that user's language; to a new address, the organization's default language. Pinned in Task 2.
4. A rate-limited login/forgot-password shows a translated "too many attempts" message instead of Nest's English default. Pinned in Task 1.
5. Prices on the landing keep the BRL currency but follow the locale's number format (`R$ 49,90` / `R$49.90`), and footer/CTA analytics events keep the same names in both languages. Pinned in Task 5.

---

## File Structure

```
packages/i18n/messages/{pt-BR,en}/{auth,public}.json                 new namespaces (registered)
packages/i18n/messages/{pt-BR,en}/{errors,validation,emails}.json    extended
apps/api/src/modules/users/modules/auth/**                           AppException, DTO keys, success messages
apps/api/src/modules/organizations/useCases/{invite-user,accept-invitation,get-invitation-by-token}.useCase.ts
apps/api/src/shared/filters/all-exceptions.filter.ts                 ThrottlerException → errors.common.tooManyRequests
apps/api/src/modules/email/emails/{emailVerification,resetPassword,organizationInvitation}.useCase.ts + templates
apps/api/src/modules/organizations/modules/departments/useCases/initialize-organization-departments.useCase.ts
apps/web/src/app/auth/**, components/auth/**                          next-intl
apps/web/src/app/invitations/**, components/dashboard/home/OnboardingPanel.tsx, app/not-found.tsx (new), app/global-error.tsx
apps/web/src/app/page.tsx, components/landing/**, components/public/TextPage.tsx, app/{terms,privacy}/page.tsx (chrome only)
apps/web/eslint.config.mjs, documentation/i18n.md
```

---

### Task 1: API auth and invitation errors

**Files:** `apps/api/src/modules/users/modules/auth/useCases/{login,register,confirm-email,resend-verification-email,forgot-password,reset-password,change-password,profile,update-profile,validate-token}.useCase.ts`, `strategies/jwt.strategy.ts`, `controllers/logout.controller.ts`, DTOs in `users/modules/auth/dtos/*` (login, register, confirm-email, forgot-password, resend-verification, reset-password, validate-token, change-password, update-profile incl. the custom CPF `defaultMessage()`), `organizations/dto/invite-user.dto.ts`, `organizations/useCases/{invite-user,accept-invitation,get-invitation-by-token}.useCase.ts`, `apps/api/src/shared/filters/all-exceptions.filter.ts`; catalogs.

**Interfaces:**
- Produces: `errors.auth.<name>` (incl. `errors.auth.emailNotConfirmed` — the code the web matches in Task 3; `errors.auth.accountLocked`, `errors.auth.sessionPasswordChanged`), `errors.invitations.<name>` (the `Convite já foi ${'aceito'|'cancelado'}` template becomes two keys), `errors.common.tooManyRequests` (the filter maps `ThrottlerException` to it, status 429 unchanged); DTO messages → `validation.auth.*`; success messages in bodies (`confirm-email`, `resend-verification`, `forgot-password`, `reset-password`, `change-password`, `logout`) via `I18nService.t(requestLocale(req), 'auth.api.…')` — put these under `errors.`-free keys in the `auth` namespace (create `packages/i18n/messages/{pt-BR,en}/auth.json` and register it here); `GET` invitation-by-token response gains `permissionSet.systemKey`.
- `validate-token` throws `AppException(401, …)` instead of plain `Error` (500 today).

- [ ] **Step 1: Failing tests** — existing specs assert `{ status, code }`; new `users/modules/auth/auth-errors.http.spec.ts` (pattern: `apps/api/src/modules/portal/portal-errors.http.spec.ts`) with `Accept-Language: en`: unconfirmed-email login → `code: 'errors.auth.emailNotConfirmed'` + English; register DTO error → English; throttled request → 429 `errors.common.tooManyRequests` English (review focus 4); forgot-password success message English; no header → today's pt verbatim. validate-token invalid → 401. Invitation-by-token returns `systemKey`.
- [ ] **Step 2: Run, verify RED.**
- [ ] **Step 3: Implement** (same statuses except validate-token).
- [ ] **Step 4: Verify** — touched specs + `src/modules/users` + organizations invitation specs + `src/shared/filters` specs + `src/modules/audit/audit-routes.spec.ts`, i18n test + check, api tsc + lint:ci; `grep -rnE "Exception\('[^']*[À-ú]|message: '[^']*[À-ú]|new Error\('[^']*[À-ú]" apps/api/src/modules/users/modules/auth` returns nothing.
- [ ] **Step 5: Commit** `feat(api): translated auth and invitation errors (i18n auth 1/5)`

### Task 2: Auth e-mails and registration defaults

**Files:** `apps/api/src/modules/email/emails/{emailVerification,resetPassword,organizationInvitation}.useCase.ts`, `templates/{email-verification,password-reset,organization-invitation}/{html.hbs,text.txt}`; senders `register.useCase.ts`, `resend-verification-email.useCase.ts`, `forgot-password.useCase.ts`, `organizations/useCases/invite-user.useCase.ts`; `organizations/modules/departments/useCases/initialize-organization-departments.useCase.ts`; `emails.json`, `auth.json`.

**Interfaces:**
- Consumes: the e-mail pattern from the portal PR (wrapper forwards `locale` — copy `emails/portalPasswordReset.useCase.ts`; `{{t}}`, `{{tStrong}}`, `{{tUpper}}`; subjects via `I18nService.t`).
- Locale rules: register / resend / forgot-password → `localeForUser(user.id)` at send time; invitation → if a user with the invitee's e-mail exists, `localeForUser(thatUser.id)`, else `localeForOrganization(orgId)`.
- Default departments (`RH`, `Financeiro`, `Contabilidade`, `Diretores`) are seeded in the organization's `defaultLanguage` via `auth.defaults.departments.*` keys (they are user data afterwards; existing orgs untouched).
- The verification e-mail heading keeps today's pt text verbatim ("Bem-vindo ao Sistema de Gestão!" is an old product name — leave the pt as is, and note it in the PR body as a copy fix for the user to decide; English uses "Welcome to Doc Era!").

- [ ] **Step 1: Failing tests** — per wrapper: `en` → English subject/body, `pt-BR` → today's text; register with `Accept-Language: en` → English verification e-mail (review focus 2); forgot-password for an `en` user requested with pt header → English (review focus 2); invite to an existing `en` user → English, to a new address in a `pt-BR` org → pt (review focus 3); register in `en` → departments seeded in English.
- [ ] **Step 2: Run, verify RED.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify** — touched specs + `src/modules/email` + `src/modules/users` + departments specs, i18n test + check, api tsc + lint:ci.
- [ ] **Step 5: Commit** `feat(api): auth e-mails in the user's language (i18n auth 2/5)`

### Task 3: Web auth pages

**Files:** `apps/web/src/app/auth/{layout,login,register,confirm-email,forgot-password,resend-verification,reset-password}/**`, `components/auth/{AuthKit,AuthBrandPanel,DocEraLogo}.tsx`, `apps/web/eslint.config.mjs`, `auth.json`.

**Interfaces:**
- Login detects "e-mail not confirmed" by `error.response?.data?.code === 'errors.auth.emailNotConfirmed'` (no text matching) — review focus 1.
- zod schemas become factories taking `t`, memoized on `t` (portal PR pattern: `useMemo(() => makeSchema(t), [t])`).
- `confirm-email` countdown → ICU plural; `AuthBrandPanel` sample-card dates formatted with `useDateFnsLocale()` from fixed `Date`s, not literal strings.
- `AuthKit` is also used by `app/admin/auth/login/page.tsx` — keep its props; admin page itself not migrated.
- `MIGRATED_I18N_DIRS` += `src/app/auth/**`, `src/components/auth/**`.

- [ ] **Step 1:** Move strings; code-based check; zod factories; plurals; dates.
- [ ] **Step 2: Verify** — web lint, `pnpm --filter web exec tsc --noEmit`, i18n test + check, pt-literal grep over the migrated dirs, `pnpm --filter web build`.
- [ ] **Step 3: Commit** `feat(web): auth pages in pt-BR and English (i18n auth 3/5)`

### Task 4: Invitations, onboarding panel, not-found and global error

**Files:** `apps/web/src/app/invitations/**`, `components/dashboard/home/OnboardingPanel.tsx`, new `apps/web/src/app/not-found.tsx`, `app/global-error.tsx`, `eslint.config.mjs`, `auth.json`, `public.json` (create + register `public` here).

**Interfaces:**
- Invitation page shows the permission set name via the existing permission-set name map (foundation: system sets render the translated name for `systemKey`; find it in `apps/web` — used by settings) using Task 1's `permissionSet.systemKey`; template strings (`Entrar em ${org}`) → ICU; adds `PublicLanguageSwitcher` via `PublicShell`'s `actions` slot.
- `not-found.tsx`: translated 404 (inside the provider) with a link home.
- `global-error.tsx`: outside the provider → static bilingual copy chosen from `document.documentElement.lang` in a lazy `useState` (portal PR pattern: `apps/portal/src/app/global-error.tsx`), `Object.hasOwn`.
- `MIGRATED_I18N_DIRS` += `src/app/invitations/**`, `src/components/dashboard/home/OnboardingPanel.tsx`, `src/app/not-found.tsx`, `src/app/global-error.tsx`.

- [ ] **Step 1:** Move strings; not-found; global-error.
- [ ] **Step 2: Verify** — web lint, tsc, i18n test + check, grep, `pnpm --filter web build`.
- [ ] **Step 3: Commit** `feat(web): invitations, onboarding and error pages in pt-BR and English (i18n auth 4/5)`

### Task 5: Landing, pricing and public chrome + docs

**Files:** `apps/web/src/app/page.tsx`, `components/landing/{landing-pricing,landing-pricing-fallback,landing-client}.tsx`, `components/public/TextPage.tsx`, `app/{terms,privacy}/page.tsx` (only the `TextPage` title/back-link chrome; legal body and metadata stay), footer/CTA analytics call sites (`trackFooterLinkClick`, `use-cta-button-click.tsx`), `eslint.config.mjs`, `public.json`, `documentation/i18n.md`.

**Interfaces:**
- Landing nav gets `PublicLanguageSwitcher`; `TextPage` too (so terms/privacy/blog have it).
- Product cards: product `name`/`description` come from the DB in pt; render a translated label from a typed map keyed by product `slug` (`public.products.<slug>.name|description`) for the known seeded slugs (e.g. `gestao-de-documentos` — read the seed migrations under `apps/api/db/migrations/*seed*product*`), falling back to the DB text for unknown slugs.
- Prices: `formatBRL` → `Intl.NumberFormat(locale, { style: 'currency', currency: 'BRL' })` with the active locale; storage tier ranges and `/mês` → ICU (review focus 5).
- Analytics: footer links and CTAs pass a stable tracking id constant (today's pt label string) separate from the translated visible label (review focus 5).
- `MIGRATED_I18N_DIRS` += `src/app/page.tsx`, `src/components/landing/**`, `src/components/public/**`.
- Docs: `documentation/i18n.md` "Status das áreas" — auth/onboarding/public done; list what stays pt (SEO metadata, legal bodies, blog) and deferred items.

- [ ] **Step 1:** Move strings; product map; price formatting; tracking ids; switchers.
- [ ] **Step 2: Verify** — web lint, tsc, i18n test + check, grep over migrated paths, `pnpm --filter web build`.
- [ ] **Step 3:** Update docs.
- [ ] **Step 4: Commit** `feat(web): landing and public pages in pt-BR and English (i18n auth 5/5)`

**Manual check (PR body):** visit the landing with an English browser → English landing, prices `R$49.90`-style; switch to pt; sign up in English → English confirmation e-mail (MailHog), confirm, log in; try logging in unconfirmed → notice in the current language; forgot password from a pt browser for that user → English e-mail; invite an existing English user and a new address; open `/does-not-exist` → translated 404.
