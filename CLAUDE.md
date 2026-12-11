# Doc Era — context for AI assistants

Multi-tenant document management (GED) and digital signature SaaS for Brazilian
organizations. The product UI and most docs are in Portuguese.

## Stack

- Monorepo: pnpm 9 workspaces + Turborepo, Node 22 (`.nvmrc`).
- `apps/api`: NestJS 11, Sequelize (sequelize-typescript) on PostgreSQL, RabbitMQ,
  S3 (MinIO locally), Stripe, PDF signing (PAdES / ICP-Brasil), OCR (tesseract.js).
- `apps/web`: Next.js (App Router), Shadcn UI + Tailwind, React Query, Axios,
  React Hook Form + Zod.
- `apps/portal`: Next.js client portal (one host per organization, `<slug>.<PORTAL_BASE_DOMAIN>`);
  talks only to the API's `/portal/*` through a same-origin `/api/*` proxy. See `documentation/portal/README.md`.
- Deploy: API and migrations as Docker images on AWS ECS (`dockerfiles/production.Dockerfile`,
  `.github/workflows/docker-build.yml`); web and portal on Vercel (separate projects). Infra in `terraform/`.

## Layout

- `apps/api/src/modules/<area>/modules/<feature>/` — `controllers/`, `useCases/`,
  `dto(s)/`, `services/`, `guards/`. Organization-scoped features live under
  `src/modules/organizations/modules/`.
- `apps/api/src/database/models/` — Sequelize models; `apps/api/db/migrations/` — migrations (JS).
- `apps/api/tests/` — Jest setup, factories, helpers and mocks.
- `apps/web/src/` — `app/` (routes), `components/`, `hooks/api/` (React Query hooks), `contexts/`, `lib/`, `types/`.
- `apps/portal/src/` — Next app (`app/`, `components/`, `lib/`); API side in `apps/api/src/modules/portal/`.
- `documentation/` — product and technical docs; `scripts/` — ops scripts (ECS, migrations, certificates).

## Running

- Everything in Docker: `docker compose up -d --build` (API on https://localhost:3030,
  web on https://localhost:3000; run `./scripts/setup-local-https.sh` first). See README.
- Without Docker: `pnpm install`, then `pnpm dev` (turbo runs api + web).
- Lint/typecheck: `pnpm --filter web lint`, `pnpm --filter api lint:ci` (`lint` applies `--fix`),
  `pnpm --filter api exec tsc --noEmit`, `pnpm --filter web exec tsc --noEmit`.

## Tests

- API tests are Jest specs next to the code (`*.spec.ts`) and hit a real Postgres
  test database (env from `apps/api/.env.test`, `.env.ci` in CI). Jest's globalSetup rebuilds
  it from `db/migrations` once per run (never `sequelize.sync()`), so the test schema is
  production's. `src/database/schema-drift.spec.ts` fails when a model and the migrations
  disagree: fix the model, add a new migration, or allow-list it there with a reason.
- Prefer running only the specs you touched, e.g.
  `cd apps/api && pnpm test src/modules/.../my.useCase.spec.ts`. CI runs the full suite
  in 4 shards. A full local run is fine when useful, from `apps/api`:
  `NODE_OPTIONS=--max-old-space-size=4096 npx jest --maxWorkers=2` (a couple of minutes
  on Node 22). Not `pnpm test -- --max-workers=2`: the script already passes
  `--max-workers=50%`, so the extra flag does not cap the workers and they exhaust the
  DB connections ("too many clients").
  If it gets heavy again, look for specs that import `AppModule`.
- Build test modules with `createTestModuleBuilder({ providers: [...] })` from
  `apps/api/tests/utils/createTestModule.ts` — never `imports: [AppModule]` (it reloads
  the whole app per spec file). It already provides config, the test DB with all models,
  `MockEventsModule`, `SharedModule` and mocked S3/SES/Stripe clients. Add
  `MockEmailModule` (`tests/mocks/email.mockModule.ts`) when the code sends email.
  Always close the module in `afterAll`. The only intended `AppModule` spec is the
  org-guard route sweep.
- Use Node 22 (`.nvmrc`); some specs fail on Node 20 (pdfjs needs `process.getBuiltinModule`).

## Backend conventions

- Business logic lives in use cases, one action per class (`*.useCase.ts`), called by thin
  controllers. Read `documentation/api/useCases.md` before adding one (transactions,
  errors, events, tests).
- Multi-tenancy: every route under `organizations/:orgId/...` must use
  `@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, ...)` plus
  `@RequireOrgPermission('<resource>.<action>')`, and every query must be scoped by
  `organizationId`. Never trust an id from the body to belong to the org.
- Auth: login sets httpOnly cookies (`de_at` user, `de_admin_at` admin; `COOKIE_DOMAIN` must
  cover web + API hosts) plus a readable `de_csrf`; the web never sees tokens (axios
  `withCredentials`, sends `X-CSRF-Token`). The global `CsrfGuard` checks cookie-authenticated
  writes (`@SkipCsrf()` to opt out); `Authorization: Bearer` still works and skips CSRF.
- Portal auth: separate JWT audience `portal`, host-only cookies `de_portal_at` + readable `de_portal_csrf`
  (no `Domain`); every portal controller carries `@PortalRoute()` (CsrfGuard picks the portal CSRF pair by
  route) and every query is scoped by the session's `organizationId` + `customerId`.
- User-facing API text (errors, validation, emails, notifications) comes from `@doc-era/i18n` catalogs:
  throw `AppException` with a catalog key; see `documentation/i18n.md`.
- Schema changes go through a new migration in `apps/api/db/migrations/`
  (`pnpm --filter api db:migrate`); never edit a migration that has shipped.
  In deploys, the migrations image runs before the API is released.

## Frontend conventions

- Follow `documentation/frontend/components-and-structure.md` (structure, React Query hooks,
  Shadcn components, permission guards).
- All user-facing text comes from `@doc-era/i18n` catalogs (pt-BR source, en kept in parity); keys, lint
  guard and migration checklist in `documentation/i18n.md`.
- Runtime config comes from `NEXT_PUBLIC_*` env vars read at runtime via `env()` from `next-runtime-env`.

## Repo hygiene

- Do not commit secrets: `.env*`, `*.pem`, `.cursor/mcp.json` (copy `.cursor/mcp.example.json`).
- PRs target `dev`; `dev` deploys to hml automatically.
