# Portal do cliente — Phase 1 (foundations + shared documents) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Org clients log in at `<org_slug>.<portal-domain>` with CPF/CNPJ + password and view/download the documents the firm explicitly shared with them.

**Architecture:** New Nest module `src/modules/portal/` with its own JWT audience (`portal`), host-only cookie and guard; org-side management under `organizations/:orgId/customers/...`. New Next app `apps/portal` that resolves the slug from the host and proxies `/api/*` to the Nest API server-side, so the session cookie is host-only on the firm's portal host.

**Tech Stack:** NestJS 11, sequelize-typescript, PostgreSQL, Jest (real DB), Next.js 15 App Router, Tailwind + Shadcn, React Query, React Hook Form + Zod.

**Spec:** `docs/superpowers/specs/2026-12-09-client-portal-design.md` (Phase 1 + "Tenant resolution", "Enabling the portal", "Client accounts and auth", "API layout", "Infra", "Testing").

## Status (keep current — next session starts here)

Branch: `feat/client-portal` (from `dev`). Execution: subagent-driven, one task at a time.
Update this block and the task checkboxes in the same commit as each task's work.

- Done: design (spec), this plan, **Task 1** (`b088f47`), **Task 2** (`a3de949`, `02c01a9`; review found CSRF pair chosen by cookie presence + iat precision bug — both fixed).
- Done: **Task 3** (`0bfbd2b`, `1058614`; invite email failures are logged, not 500; disabling client folders also disables the portal).
- Done: **Task 4** (`7fb0759`; approved — 7 minor hardening items deferred to the final review: login/forgot timing, lockout reset after expiry, duplicate-document pick, reset active check).
- Done: **Task 5** (`73534be`; approved).
- Done: **Task 6** (`b80daad`, `6b6ec04`; isolation tests added in fix round).
- Done: **Task 7** (`8df0d7d`; approved). API side of phase 1 complete.
- Done: **Task 8** (`c43961f`, `b95f89e`; Docker verified: portal on `https://<slug>.portal.localhost:3002`, login/activate/logout through the proxy, host-only cookies).
- Done: **Task 9** (`8eb6bc4`, `ae43cbf`; added API `GET /portal/documents/:documentId` so the viewer doesn't depend on the list).
- Done: **Task 10** (`c15200d`, `6578b36`; slug added to `GET /users/me/organizations`; web env `NEXT_PUBLIC_PORTAL_BASE_DOMAIN` + `NEXT_PUBLIC_PORTAL_URL_TEMPLATE`). UI not yet clicked through in a browser.
- Done: **Task 11** (`62815a8`, `2051ea2`, `9aaf3b1`; `documentation/portal/README.md` has the production checklist).
- Done: whole-branch final review (opus) — no cross-org/cross-client leak; fix wave `b795e1a`..`90cf654` (share checks department ACL; slug DB default for the deploy window; portal rate limits per real client IP via `X-Portal-Client-IP` + shared `PORTAL_PROXY_SECRET`, plus per CPF/CNPJ; login/forgot timing + lockout fixes; guard fails closed; logout skips CSRF; inactive clients can't be invited). Portal Docker image fix after that. Full API suite: 298 suites / 2929 tests green with `npx jest --maxWorkers=2`.
- Next: phase 1 validated by the user (2026-12-10; PDF viewer fix `4acfa4e`, design applied `498c83c`). Phase 2 plan: `docs/superpowers/plans/2026-12-10-client-portal-phase-2.md` — its Status block is now the source of truth. Merge to `dev` still the user's call.
- How to validate locally: stack is running (`docker compose ps`). Firm UI https://localhost:3000 (org "Thiago Kairala": Clientes → client settings → portal switch; client page → "Acesso ao portal"; client documents → "Visível no portal"). Portal https://thiago-kairala.portal.localhost:3002 — test client CPF 529.982.247-25 / password `Verif1cacao!Task9`. Invite emails land in mailhog. If the portal cert isn't trusted, re-run `./scripts/setup-local-https.sh --force`.
- Design (2026-12-10, in progress): portal visual design on a Claude Design canvas built on the "Doc Era" design system — https://claude.ai/artifact/7Hjmvm8MBYGjCMvgw665L3 . Covers all 4 phases (auth screens; Início/Documentos/Documento/Solicitações/Assinaturas/Tarefas desktop; 4 phone screens). Phase 1 screens applied to `apps/portal` (auth screens, header, Documentos, Documento, not-found); phase 2–4 screens and design-only ideas (Início pending list, "Novo" badge, firm contact panel, "Marcar como paga", signing code) wait for their phases. PDF viewer StrictMode fix: `4acfa4e`.
- Blockers / open questions: none. Portal domain still undecided (spec recommends a delegated `portal.<brand>.com.br` zone); needed only by Task 11 / deploy.
- Follow-ups not done in phase 1 (carry into phase 2 or a hardening PR):
  - Deferred to phase 2 by ruling: portal "change password" while logged in; org logo in the portal header.
  - Prod deploy needs `PORTAL_BASE_DOMAIN` and `PORTAL_PROXY_SECRET` keys in the API secret (missing key → ECS task won't start) and the same `PORTAL_PROXY_SECRET` on the portal Vercel project; S3 CORS for portal origins; see `documentation/portal/README.md` checklist.
  - Signup without invitation: `Workspace` slug probing + concurrent-signup race → unmapped UniqueConstraintError (500).
  - Portal `client-ip.ts` prefers `x-real-ip` (local Caddy doesn't strip it; Vercel prod fine); forgot-password small residual timing; per-document limiter is in-memory per instance.
  - Test gaps: cross-customer share (same org) on the org side; unshare/update-version on trashed docs; no-version share 400; audience-swap cookie test in the sweep; `latestVersionId` returns `''` instead of null.
  - UX: no signal when an invite email failed to send; link-document `visibleInPortal` not wired in the UI; duplicated download handler / PUBLIC_PATHS in the portal app.
- Notes for next session:
  - Rulings so far: `buildPortalUrl` lives in `apps/api/src/modules/portal/portal-url.ts`; if schema-drift flags Task 4's functional index, allow-list it with a reason; the controller updates this Status block in a separate commit after each task's review.
  - Follow-up (minor, from Task 1 review): signup without invitation names the org `Workspace`, so slugs probe `workspace`, `workspace-2`, … sequentially, and two concurrent signups can race into an unmapped `UniqueConstraintError` (500). Fix with a random suffix or retry-on-conflict, either in Task 2 or a small follow-up PR.
  - Task 2 additions later tasks must use: `@PortalRoute()` decorator (CSRF guard picks the portal pair by route) — every portal controller must carry it; Task 7's sweep should assert it.
  - Release blocker to handle in Task 11: API env `PORTAL_BASE_DOMAIN` must be provisioned (ECS/terraform) — `buildPortalUrl` throws without it.
  - User request (2026-12-10): when done, Docker + docker compose must be fully set up for local portal dev (portal service, HTTPS via Caddy on `<slug>.localhost`, cert covering `*.localhost`, API `PORTAL_BASE_DOMAIN`, README) — folded into Task 8 and verified with `docker compose up` before finishing.
  - Docker on this Mac: if pulls fail with `error getting credentials`, the `desktop` credential helper is hanging (keychain locked); use a credential-free config: `DOCKER_CONFIG=<dir with {"currentContext":"desktop-linux"} + symlinks to ~/.docker/contexts, cli-plugins, buildx>`.
  - Dev DB was seeded during Task 8 verification: org "Thiago Kairala" has `portal_enabled=true`, plus a test customer (CPF 529.982.247-25) with an active portal account (password `Verif1cacao!Task9`, set during Task 9 verification). Production S3 bucket CORS must allow the portal origins (GET/HEAD + Range) — Task 11 checklist.
  - Local tests: compose Postgres (`database.docera.local`) runs under amd64 emulation and is slow; under the full suite with 2 workers, 8 suites timed out but pass in isolation.

## Global Constraints

- All user-facing text pt-BR.
- Schema changes only via new migrations in `apps/api/db/migrations/` (timestamp prefix after `20261210100000`); `src/database/schema-drift.spec.ts` must pass.
- Tests: `createTestModuleBuilder({ providers: [...] })`, never `imports: [AppModule]` (except the route sweep in `organization-permissions.guard.spec.ts`); close the module in `afterAll`; add `MockEmailModule` when email is sent.
- Every org route: `@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)` + `@RequireOrgPermission(...)`; every query scoped by `organizationId`.
- Every portal query scoped by the session's `organizationId` **and** `customerId`. Never take an org/customer/account id from the path or body as authority.
- Portal cookie `de_portal_at` and CSRF cookie `de_portal_csrf`: httpOnly (csrf: not httpOnly), Secure, SameSite=Lax, **no Domain attribute**.
- Portal JWT audience `portal`; claims `sub=accountId`, `org=organizationId`, `cust=customerId`.
- Login failures always return 401 `"CPF/CNPJ ou senha inválidos"` (same message for unknown org, customer, account, wrong password, disabled).
- Unknown slug, disabled portal and lapsed Clientes product return the same 404 `"Portal não encontrado"`.
- Invite token TTL 7 days, reset token TTL 1 hour; tokens stored as SHA-256 hashes, single-use.
- Lockout: 5 failed logins → locked 15 minutes.
- Slug: `^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$` (3–40 chars), reserved: `www, api, app, admin, portal, hml, dev, staging, static, assets, mail, smtp, status, docs, help, suporte, blog, cdn`.
- Shares pin a version: client sees `customer_documents.portal_version_id`, never "latest".
- Portal requires `customer_settings.client_folders_enabled = true` to be enabled.
- Node 22.

## Review Focus

1. **CPF/CNPJ typed with punctuation** (`123.456.789-00`) while `customers.document` holds it unformatted (or the reverse) → login must still match. Pinned in Task 4 (`normalizes punctuation on both sides`).
2. **A client whose CPF/CNPJ the firm edits after invite** → old identifier stops working, new one works, no second account. Pinned in Task 4.
3. **Document trashed or unlinked after sharing** → disappears from portal list and its download returns 404. Pinned in Task 6.
4. **Customer soft-deleted / set inactive / account revoked while a session is open** → next portal request 401. Pinned in Task 2.
5. **Same CPF registered as client in two orgs** → each portal logs in only to its own org's account; token from org A on org B's slug → 401. Pinned in Task 4 and Task 7.

---

## File structure

```
apps/api/
  db/migrations/
    20261211100000-organization-slug.js
    20261211100100-client-portal-foundations.js
  src/database/models/
    organization.model.ts                 (modify: slug)
    customer-settings.model.ts            (modify: portalEnabled)
    customer-document.model.ts            (modify: portal columns)
    customer-account.model.ts             (create)
    customer-account-token.model.ts       (create)
  src/shared/
    auth/jwt-config.ts                    (modify: portal audience + signer)
    auth/auth-cookies.ts                  (modify: portal session kind, host-only)
    csrf/csrf.guard.ts                    (modify: portal cookie pair)
    utils/slug.ts                         (create)
    utils/tax-id.ts                       (create: normalizeTaxId, isCnpj)
  src/modules/organizations/
    useCases/update-organization-slug.useCase.ts (+ controller, dto)
    modules/customers/
      useCases/portal/                    (enable, invite, resend, revoke, get status, share, unshare, update shared version)
      controllers/portal/                 (org-side portal endpoints)
  src/modules/portal/
    portal.module.ts
    auth/  (strategy, guard, decorator, resolve-org, activate, login, logout, me, forgot, reset)
    documents/ (list shared, get file url)
  src/modules/email/emails/portalInvitation.useCase.ts, portalPasswordReset.useCase.ts
  src/modules/email/templates/portal-invitation/, portal-password-reset/
  tests/factories/customerAccount.factory.ts
apps/portal/   (new Next app)
apps/web/      (org-side UI)
```

---

### Task 1: Organization slug

**Files:**
- Create: `apps/api/db/migrations/20261211100000-organization-slug.js`, `apps/api/src/shared/utils/slug.ts`, `apps/api/src/shared/utils/slug.spec.ts`, `apps/api/src/modules/organizations/useCases/update-organization-slug.useCase.ts` (+ `.spec.ts`), controller + dto next to the existing org settings controllers
- Modify: `apps/api/src/database/models/organization.model.ts`, org creation use case (assign slug on create)

**Interfaces:**
- Produces: `slugify(name: string): string`; `isValidSlug(slug: string): boolean`; `RESERVED_SLUGS: ReadonlySet<string>`; `generateUniqueSlug(name: string, exists: (s: string) => Promise<boolean>): Promise<string>`; `Organization.slug: string` (NOT NULL, unique, lowercase); `PUT organizations/:orgId/slug { slug }` guarded with `settings.edit`.

- [x] **Step 1: Failing tests for `slug.ts`**: `slugify('Contabilidade São João Ltda.') === 'contabilidade-sao-joao-ltda'`; `slugify('  A  ')` padded to ≥3 chars (`'a'` → `'a-org'` style: append `-org` when shorter than 3); truncates to 40 without trailing `-`; `isValidSlug('www') === false` (reserved); `isValidSlug('Firma') === false`; `isValidSlug('firma-a') === true`; `generateUniqueSlug('Firma A', exists)` returns `firma-a-2` when `firma-a` exists, `firma-a-3` when both exist; reserved names get `-2` too.
- [x] **Step 2:** `cd apps/api && pnpm test src/shared/utils/slug.spec.ts` → FAIL (module missing).
- [x] **Step 3: Implement `slug.ts`** (NFD + strip diacritics, lowercase, non-alnum → `-`, collapse, trim `-`).
- [x] **Step 4:** Run → PASS.
- [x] **Step 5: Migration**: add `organizations.slug VARCHAR(40)` nullable; backfill all orgs (incl. soft-deleted) in JS with the same algorithm inlined (migrations can't import TS), ordered by `created_at`, de-duplicating in memory; then `NOT NULL` + unique index `organizations_slug_unique`. `down` drops the column.
- [x] **Step 6: Model** `slug` column + index; org creation assigns `generateUniqueSlug(name, …)`. Existing org-creation spec asserts a valid slug is set.
- [x] **Step 7: `UpdateOrganizationSlugUseCase.execute({ organizationId, slug }): Promise<{ slug: string }>`** — tests: invalid → 400 `"Endereço inválido"`; reserved → 400 same message; taken by another org → 409 `"Este endereço já está em uso"`; same slug → no-op; success lowercases nothing (input must already be valid).
- [x] **Step 8:** `pnpm test src/shared/utils/slug.spec.ts src/modules/organizations/useCases/update-organization-slug.useCase.spec.ts src/database/schema-drift.spec.ts` → PASS.
- [x] **Step 9: Commit** `feat(api): organization slug for portal addresses`.

### Task 2: Portal schema, session primitives and guard

**Files:**
- Create: migration `20261211100100-client-portal-foundations.js`; models `customer-account.model.ts`, `customer-account-token.model.ts` (register in the model list used by `tests/utils/models.ts` and the DB module); `src/shared/utils/tax-id.ts` (+ spec); `src/modules/portal/portal.module.ts`; `src/modules/portal/auth/portal-jwt.strategy.ts`, `portal-auth.guard.ts`, `get-portal-session.decorator.ts`, `portal-jwt.strategy.spec.ts`; `tests/factories/customerAccount.factory.ts`
- Modify: `customer-settings.model.ts`, `customer-document.model.ts`, `shared/auth/jwt-config.ts`, `shared/auth/auth-cookies.ts`, `shared/csrf/csrf.guard.ts` (+ their specs), `app.module.ts` (import `PortalModule`)

**Interfaces:**
- Produces (schema):
  - `customer_settings.portal_enabled BOOLEAN NOT NULL DEFAULT false`
  - `customer_accounts`: `id uuid pk`, `organization_id fk CASCADE`, `customer_id fk customers CASCADE UNIQUE`, `email varchar(255) not null`, `password_hash varchar(255) null`, `status enum('invited','active','disabled') not null default 'invited'`, `representative_name varchar(200) null`, `representative_cpf varchar(11) null`, `invited_by_member_id fk organization_members SET NULL`, `invited_at`, `activated_at`, `last_login_at`, `last_password_changed_at`, `failed_login_count int not null default 0`, `locked_until`, timestamps. Index `(organization_id)`.
  - `customer_account_tokens`: `id`, `customer_account_id fk CASCADE`, `type enum('invite','reset')`, `token_hash varchar(64) unique`, `expires_at`, `used_at null`, `created_at`.
  - `customer_documents`: `visible_in_portal BOOLEAN NOT NULL DEFAULT false`, `portal_version_id uuid null fk document_versions SET NULL`, `shared_at timestamp null`, `shared_by_member_id uuid null fk organization_members SET NULL`.
  - Permissions `customers.portal_manage` ("Gerenciar acesso de clientes ao portal") and `customers.portal_share` ("Compartilhar documentos no portal do cliente"), granted to default sets `Proprietário, Administrador, Owner, Admin` with the same SQL as `20261208140000-grant-customer-permissions-to-default-sets.js`; also add them to `InitializeOrganizationPermissionSetsUseCase` if it lists permissions explicitly.
- Produces (code):
  - `normalizeTaxId(value: string): string` (digits only); `isCnpj(digits: string): boolean` (length 14); `isValidCpf(digits: string): boolean` (move/reuse the validator from `execute-external-signature.useCase.ts`).
  - `PORTAL_TOKEN_AUDIENCE = 'portal'`; `signPortalAccessToken({ sub, org, cust }): string` (TTL `ACCESS_TOKEN_TTL`).
  - `auth-cookies.ts`: `PORTAL_AUTH_COOKIE = 'de_portal_at'`, `PORTAL_CSRF_COOKIE = 'de_portal_csrf'`; `setPortalAuthCookies(req, res, token)`, `clearPortalAuthCookies(res)`, `readPortalAuthCookie(req)`. Options = `baseOptions()` **without** `domain`. `hasAuthCookie` stays user/admin only.
  - `CsrfGuard`: when the request carries `de_portal_at`, compare `de_portal_csrf` cookie with `X-CSRF-Token`; user/admin behaviour unchanged.
  - `PortalJwtStrategy` (passport name `'portal-jwt'`, extractor: portal cookie only — no Bearer), `validate` returns `PortalSession = { accountId: string; organizationId: string; customerId: string }`.
  - `PortalAuthGuard` = `AuthGuard('portal-jwt')` + checks `req.portalOrganizationId` (set by `PortalOrgResolver`, Task 4) equals `session.organizationId` when present.
  - `@GetPortalSession(): PortalSession`.
  - Factory `createCustomerAccount({ organizationId, customerId, status?, password?, email? })`.

- [x] **Step 1: Failing tests**
  - `tax-id.spec.ts`: `normalizeTaxId('123.456.789-09') === '12345678909'`; `isCnpj('11222333000181') === true`; `isValidCpf('11111111111') === false`.
  - `auth-cookies` spec: portal cookie set without `domain` even when `COOKIE_DOMAIN` is set; httpOnly true for `de_portal_at`, false for `de_portal_csrf`.
  - `csrf.guard.spec.ts`: POST with `de_portal_at` and no header → 403; with matching `de_portal_csrf`/header → passes; user `de_csrf` value does not satisfy a portal request.
  - `portal-jwt.strategy.spec.ts` (real DB): valid token → session; user-audience token → 401; account `disabled` → 401; account `invited` → 401; customer soft-deleted → 401; customer `isActive=false` → 401; `portal_enabled=false` → 401; token `iat` before `last_password_changed_at` → 401.
  - jwt-config spec: user strategy options reject a portal token (audience).
- [x] **Step 2:** Run the four specs → FAIL.
- [x] **Step 3: Migration + models + factory.** Migration `down` drops in reverse order and deletes the two permissions.
- [x] **Step 4: Implement tax-id, jwt-config, auth-cookies, csrf, strategy, guard, decorator, `PortalModule`.**
- [x] **Step 5:** `pnpm test src/shared src/modules/portal src/database/schema-drift.spec.ts` → PASS.
- [x] **Step 6: Commit** `feat(api): portal accounts schema, portal session and guard`.

### Task 3: Org side — enable portal and manage client accounts

**Files:**
- Create under `src/modules/organizations/modules/customers/`: `useCases/portal/update-portal-settings.useCase.ts`, `invite-customer-to-portal.useCase.ts`, `resend-portal-invite.useCase.ts`, `revoke-customer-portal-access.useCase.ts`, `get-customer-portal-access.useCase.ts` (+ specs); `controllers/portal/customer-portal-access.controller.ts`; dtos `invite-customer-to-portal.dto.ts`; `src/modules/email/emails/portalInvitation.useCase.ts` + `templates/portal-invitation/{html,text}.hbs`
- Modify: `update-customer-settings.dto.ts` / use case + `get-customer-settings.useCase.ts` (expose `portalEnabled`), `delete-customer.useCase.ts` (disable account), `update-customer.useCase.ts` (no change in behaviour; account follows `customer_id`), audit route map (register new routes, like commit `0523bd5`)

**Interfaces:**
- Consumes: Task 2 models, `normalizeTaxId`, `isCnpj`, `isValidCpf`; `Organization.slug`.
- Produces:
  - `PUT organizations/:orgId/customer-settings` accepts `portalEnabled?: boolean` (`settings.edit`). Enabling when `clientFoldersEnabled` is false → 400 `"Ative as pastas de clientes antes de ativar o portal"`.
  - `GET organizations/:orgId/customers/:customerId/portal-access` (`customers.read`) → `{ status: 'not_invited' | 'invited' | 'active' | 'disabled'; email: string | null; invitedAt: string | null; activatedAt: string | null; lastLoginAt: string | null; representativeName: string | null; portalUrl: string }`.
  - `POST …/portal-access` (`customers.portal_manage`) body `{ email: string; representativeName?: string; representativeCpf?: string }` → 201 same shape.
  - `POST …/portal-access/resend` and `DELETE …/portal-access` (revoke → `disabled`) (`customers.portal_manage`).
  - `buildPortalUrl(slug: string, path = '/'): string` from env `PORTAL_BASE_DOMAIN` (e.g. `portal.docera.com.br`) → `https://${slug}.${PORTAL_BASE_DOMAIN}${path}`; local `PORTAL_BASE_URL_SCHEME`/port via env `PORTAL_URL_TEMPLATE` default `https://{slug}.{domain}`.
  - `createPortalToken(accountId, type, ttlMs, transaction): Promise<string>` (returns raw token, stores sha256) in `src/modules/portal/auth/portal-tokens.ts` — also used by Task 4.

- [x] **Step 1: Failing specs** (with `MockEmailModule`):
  - invite: portal disabled → 400 `"O portal do cliente não está ativo"`; customer without `document` → 400 `"Cadastre o CPF/CNPJ do cliente antes de convidar"`; CNPJ customer without representative name/valid CPF → 400 `"Informe o nome e o CPF do representante legal"`; customer of another org → 404; success creates `invited` account, one `invite` token expiring in 7 days, sends one email whose link is `https://<slug>.<domain>/ativar?token=<raw>`; inviting an `active` account → 409 `"Este cliente já tem acesso ao portal"`; inviting a `disabled` account re-invites (status `invited`, password cleared, new token).
  - resend: only for `invited`; invalidates previous unused invite tokens.
  - revoke: status `disabled`, unused tokens marked used.
  - delete customer: account becomes `disabled`.
  - settings: enabling with client folders off → 400; on → `portalEnabled=true`.
- [x] **Step 2:** Run → FAIL.
- [x] **Step 3: Implement** use cases, email (subject `"<Org name> convidou você para o portal do cliente"`), controller with `@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)`.
- [x] **Step 4:** Run specs + `src/modules/organizations/guards/organization-permissions.guard.spec.ts` (route coverage) → PASS.
- [x] **Step 5: Commit** `feat(api): invite clients to the portal`.

### Task 4: Portal auth endpoints

**Files:**
- Create in `src/modules/portal/auth/`: `portal-org-resolver.middleware.ts`, `resolve-portal-organization.useCase.ts`, `activate-portal-account.useCase.ts`, `portal-login.useCase.ts`, `portal-forgot-password.useCase.ts`, `portal-reset-password.useCase.ts`, `get-portal-me.useCase.ts`, `portal-auth.controller.ts`, dtos (+ specs); email `portalPasswordReset.useCase.ts` + template

**Interfaces:**
- Consumes: Task 2 primitives, `createPortalToken`, `buildPortalUrl`.
- Produces:
  - `PortalOrgResolver` middleware on `/portal/*`: reads `X-Portal-Slug`, resolves via `ResolvePortalOrganizationUseCase.execute({ slug }): Promise<{ organizationId: string; name: string }>` (404 `"Portal não encontrado"` when slug unknown, org inactive/deleted, `portal_enabled` false, or Clientes product inactive via `CheckCustomerProductActiveUseCase`); sets `req.portalOrganizationId`.
  - `GET /portal/context` (public) → `{ organizationName: string }` (for the login page header).
  - `POST /portal/auth/activate { token, password }` → sets password (min 8 chars, same rules as member register DTO), status `active`, `activated_at`, consumes token, logs in (sets cookies) → `{ customerName: string }`. Token for another org's slug → 400 `"Link inválido ou expirado"`.
  - `POST /portal/auth/login { document, password }` → cookies + `{ customerName: string }`. `@Throttle(LOGIN_THROTTLE)`; `@SkipCsrf()`.
  - `POST /portal/auth/logout` → clears cookies, 204.
  - `GET /portal/auth/me` (`PortalAuthGuard`) → `{ customerName: string; organizationName: string; representativeName: string | null }`.
  - `POST /portal/auth/forgot-password { document }` → always 204; sends reset email to account email when account `active`.
  - `POST /portal/auth/reset-password { token, password }` → sets password, `last_password_changed_at`, consumes token, 204.

- [x] **Step 1: Failing specs**
  - resolve: unknown / disabled portal / product inactive all → identical 404.
  - login: correct → token with `aud=portal`, `org`, `cust`; **normalizes punctuation on both sides** (`customers.document='123.456.789-09'` + input `'12345678909'` and the reverse); wrong password → 401 `"CPF/CNPJ ou senha inválidos"`, `failed_login_count` +1; 5th failure sets `locked_until` ≈ now+15min and locked login → same 401; `invited` / `disabled` account → same 401; **same CPF in org A and org B**: logging in on B's slug with A's password → 401, with B's password → session for B's account; **CPF edited by the firm** after activation: old document → 401, new document → success.
  - activate: expired/used token → 400; success sets status and returns cookies; token reuse → 400.
  - forgot/reset: unknown document → 204 and no email; reset with token issued before a newer one still valid until used/expired (no cross-invalidation needed); reset sets `last_password_changed_at` so an older JWT fails `PortalJwtStrategy`.
- [x] **Step 2:** Run → FAIL.
- [x] **Step 3: Implement.** Lookup: `Customer.findAll({ where: { organizationId } , attributes: ['id','document'] })` filtered in SQL by `regexp_replace(document, '\D', '', 'g') = :digits` (add a functional index `customers_org_document_digits_idx` on `(organization_id, regexp_replace(document,'\D','','g'))` in this task's migration `20261211100200-customers-document-digits-index.js`).
- [x] **Step 4:** Run → PASS.
- [x] **Step 5: Commit** `feat(api): portal login, activation and password reset`.

### Task 5: Org side — share documents in the portal

**Files:**
- Create: `useCases/portal/share-customer-document.useCase.ts`, `unshare-customer-document.useCase.ts`, `update-shared-document-version.useCase.ts` (+ specs), `controllers/portal/customer-document-sharing.controller.ts`
- Modify: `list-customer-documents.useCase.ts` (+ spec) to return portal fields; `link-document-to-customer` dto/use case accepts optional `visibleInPortal`

**Interfaces:**
- Produces:
  - `PUT organizations/:orgId/customers/:customerId/documents/:documentId/portal` (`customers.portal_share`) → sets `visible_in_portal=true`, `portal_version_id` = document's latest version, `shared_at`, `shared_by_member_id`. Body `{ notify?: boolean }`; when true and account `active`, email `"Novo documento disponível no portal"` (reuse a generic template with org name + link `buildPortalUrl(slug, '/documentos')`).
  - `DELETE …/portal` → `visible_in_portal=false`, `portal_version_id=null`.
  - `POST …/portal/update-version` → `portal_version_id` = latest version.
  - `ListCustomerDocuments` items gain `{ visibleInPortal: boolean; portalVersionId: string | null; latestVersionId: string; portalOutdated: boolean }`.
- [x] **Step 1: Failing specs:** share requires the document linked to that customer in that org (else 404); share pins the current latest version; after a new version is added, list shows `portalOutdated=true` and `portalVersionId` unchanged; update-version moves it; unshare clears; trashed document → share 404; portal disabled → 400 `"O portal do cliente não está ativo"`.
- [x] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run + route sweep → PASS.
- [x] **Step 5: Commit** `feat(api): share client documents in the portal`.

### Task 6: Portal — list and open shared documents

**Files:**
- Create in `src/modules/portal/documents/`: `list-portal-documents.useCase.ts`, `get-portal-document-file.useCase.ts`, `portal-documents.controller.ts` (+ specs)

**Interfaces:**
- Consumes: `PortalSession`, `GetSignedUrlUseCase.execute({ storageFileId })`.
- Produces:
  - `GET /portal/documents?page=&limit=&search=` (`PortalAuthGuard`) → `{ items: Array<{ id: string; name: string; sharedAt: string; mimeType: string; size: number }>; total: number }`, newest share first.
  - `GET /portal/documents/:documentId/file?disposition=inline|attachment` → `{ url: string; expiresIn: number }` for `portal_version_id`'s storage file.
- [x] **Step 1: Failing specs:** lists only `visible_in_portal=true` links of the session's customer in the session's org; another client's shared doc → 404 on file; not-shared linked doc → 404; **trashed after sharing** → absent from list, file 404; **unlinked after sharing** → absent, 404; file URL is for the pinned version even when a newer version exists.
- [x] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [x] **Step 5: Commit** `feat(api): portal shared documents`.

### Task 7: Portal route sweep

**Files:**
- Modify: `src/modules/organizations/guards/organization-permissions.guard.spec.ts` (new `describe('portal routes')`, reusing its `discoverRoutes`)

- [x] **Step 1: Tests:** every route whose path starts with `portal/` uses `PortalAuthGuard`, except the reviewed public list `['GET portal/context', 'POST portal/auth/login', 'POST portal/auth/activate', 'POST portal/auth/logout', 'POST portal/auth/forgot-password', 'POST portal/auth/reset-password']`; no `portal/` route uses `JwtAuthGuard`; a member `de_at` cookie on `GET /portal/documents` → 401; a portal cookie on `GET /organizations/:orgId/customers` → 401; portal cookie of org A with `X-Portal-Slug` of org B on `GET /portal/documents` → 401.
- [x] **Step 2:** Run → PASS (fix guards if not).
- [x] **Step 3: Commit** `test(api): portal route guard sweep`.

### Task 8: `apps/portal` scaffold, proxy and auth screens

**Files:**
- Create: `apps/portal/` (`package.json` name `portal`, Next 15.5 / React 19.1 matching `apps/web`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `components.json`, `src/app/globals.css` copied from web tokens, `src/components/ui/{button,input,label,form,sonner,spinner,skeleton,table,badge}.tsx` copied from `apps/web`), `src/middleware.ts`, `src/lib/slug-from-host.ts`, `src/lib/slug-from-host.check.ts`, `src/app/api/[...path]/route.ts`, `src/lib/api.ts`, pages `src/app/(auth)/entrar/page.tsx`, `ativar/page.tsx`, `esqueci-senha/page.tsx`, `redefinir-senha/page.tsx`, `src/app/nao-encontrado/page.tsx`
- Modify: root `README.md` (portal section), `docker-compose.yml` (service `portal.docera.local`, port 3002), `.env.example` files

**Interfaces:**
- Produces:
  - `slugFromHost(host: string, baseDomain: string): string | null` — `firma-a.portal.docera.com.br` with base `portal.docera.com.br` → `firma-a`; strips port; `firma-a.localhost:3002` with base `localhost` → `firma-a`; nested (`a.b.<base>`) or bare base → `null`.
  - Env (server-only): `PORTAL_BASE_DOMAIN`, `API_INTERNAL_URL`.
  - Middleware: no slug → rewrite to `/nao-encontrado`; unauthenticated (no `de_portal_at`) on app routes → redirect `/entrar`.
  - Proxy `src/app/api/[...path]/route.ts`: forwards method, body (stream), query, `cookie`, `content-type`, `x-csrf-token`, `user-agent`, `x-forwarded-for` to `${API_INTERNAL_URL}/portal/${path}`, adds `X-Portal-Slug`; returns status, body and every `Set-Cookie` header unchanged (API already omits Domain). Only `portal/*` is reachable (path is always prefixed).
  - `src/lib/api.ts`: axios `baseURL: '/api'`, `withCredentials`, sends `X-CSRF-Token` from `de_portal_csrf` on unsafe methods; 401 → redirect `/entrar`.
- [x] **Step 1:** Write `slug-from-host` cases above as a tiny assertion script `apps/portal/src/lib/slug-from-host.check.ts` run with `pnpm --filter portal exec tsx src/lib/slug-from-host.check.ts` (add `tsx` devDependency) → FAIL.
- [x] **Step 2:** Implement → PASS.
- [x] **Step 3:** Pages: login (`CPF ou CNPJ`, `Senha`, `Entrar`, link `Esqueci minha senha`, org name from `/api/context`), activate (`Crie sua senha` + confirm), forgot, reset; Zod schemas; pt-BR errors from API messages.
- [x] **Step 4:** `pnpm --filter portal exec tsc --noEmit && pnpm --filter portal lint && pnpm --filter portal build` → all pass.
- [x] **Step 5: Manual check** with docker compose: create org with portal on, invite a client (mailhog), open `https://<slug>.localhost:3002/ativar?token=…`, set password, log out, log in with formatted CPF; open another slug → `/nao-encontrado`; cookie in devtools has no Domain.
- [x] **Step 6: Commit** `feat(portal): portal app with login, activation and password reset`.

### Task 9: `apps/portal` documents screens

**Files:**
- Create: `src/app/(app)/layout.tsx` (header: org name, client name/representative, `Sair`), `src/app/(app)/documentos/page.tsx`, `src/app/(app)/documentos/[id]/page.tsx` (PDF viewer reusing `pdfjs-dist` 4.8.69 + worker setup from `apps/web/src/lib/pdf-worker.ts`; non-PDF → download only), `src/hooks/use-portal-documents.ts`, `src/hooks/use-portal-me.ts`
- [x] **Step 1:** Implement list (name, `Compartilhado em dd/MM/yyyy`, `Visualizar`, `Baixar`), empty state `"Nenhum documento compartilhado com você ainda."`, search; `/` redirects to `/documentos`.
- [x] **Step 2:** `tsc`, lint, build → pass.
- [x] **Step 3: Manual check:** share a PDF from the web app → visible; upload v2 → portal still shows v1 until "Atualizar no portal"; unshare → gone; other client of same org sees nothing.
- [x] **Step 4: Commit** `feat(portal): shared documents list and viewer`.

### Task 10: `apps/web` org-side UI

**Files:**
- Modify/create in `apps/web/src`: customer settings page (switch `Portal do cliente`, disabled with hint when client folders off; shows portal address), org settings (field `Endereço do portal` editing slug with preview `https://<slug>.<NEXT_PUBLIC_PORTAL_BASE_DOMAIN>` and warning `"Links já enviados aos clientes deixarão de funcionar"`), client detail page card `Acesso ao portal` (status badge, `Convidar`, `Reenviar convite`, `Revogar acesso`, representative fields when CNPJ; warning on CPF/CNPJ edit when account active: `"Este cliente acessa o portal com este CPF/CNPJ"`), client documents list (switch `Visível no portal`, `Atualizar no portal` button when `portalOutdated`, optional "avisar cliente" checkbox in share confirm); hooks in `hooks/api/customers/` (`useCustomerPortalAccess`, `useInviteCustomerToPortal`, `useResendPortalInvite`, `useRevokePortalAccess`, `useShareCustomerDocument`, `useUnshareCustomerDocument`, `useUpdateSharedDocumentVersion`, `useUpdateOrganizationSlug`); permission gating with `customers.portal_manage` / `customers.portal_share` per `documentation/frontend/components-and-structure.md`.
- [x] **Step 1:** Implement.
- [x] **Step 2:** `pnpm --filter web exec tsc --noEmit && pnpm --filter web lint` → pass.
- [x] **Step 3: Manual check:** full flow from Task 8/9 driven from the web UI; member without `customers.portal_share` doesn't see the switch.
- [x] **Step 4: Commit** `feat(web): manage client portal access and shared documents`.

### Task 11: Deploy wiring and docs

**Files:**
- Modify: `documentation/` (new `documentation/portal/README.md`: architecture, env vars, DNS/Vercel wildcard setup with the delegated-zone recommendation), `CLAUDE.md` (layout line for `apps/portal`, portal auth line), `.github/workflows` only if web has a CI job to mirror (typecheck/lint/build for `portal`), API env docs (`PORTAL_BASE_DOMAIN`, `PORTAL_URL_TEMPLATE`), `terraform/` only if API env vars are managed there.
- [x] **Step 1:** Write docs and CI job.
- [x] **Step 2:** `pnpm --filter api lint:ci && pnpm --filter api exec tsc --noEmit && cd apps/api && pnpm test -- --max-workers=2` → all pass.
- [x] **Step 3: Commit** `docs: client portal setup`.

---

Phases 2–4 (requests/uploads, portal signing, tasks) get their own plans after phase 1 ships, per the spec.
