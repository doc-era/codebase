# hml Web on Vercel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve the hml web app from Vercel, calling the API on AWS at its own hostname.

**Architecture:** `hml.docera.kairala.com.br` is Vercel project `kairala/codebase` (root `apps/web`); `api.hml.docera.kairala.com.br/api` is the existing ALB. hml Terraform drops the web ECS resources.

**Tech Stack:** Next.js 15, NestJS, Terraform (AWS ~> 5.0), GitHub Actions, Vercel CLI.

**Spec:** `docs/superpowers/specs/2026-12-08-hml-vercel-design.md`

## Global Constraints

- hml only. `terraform/environments/prd` is not edited and its plan must not change. `dev` is not touched.
- Branch `feat/hml-vercel`; Vercel deploys from `main`.
- Node `22.x`, pnpm 9.
- Never run `terraform apply`. Ask before pushing or merging.
- Never print secret values from `terraform.tfvars`.

## Review Focus

- A look-alike origin (`https://hml.docera.kairala.com.br.evil.com`) is rejected (Task 1).
- A preview link such as `https://codebase-git-feat-x-kairala.vercel.app` is accepted (Task 1).
- Spaces or a trailing comma in the origins variable still work; an empty value means any origin (Task 1).
- The shared ALB module change does not destroy or recreate prd's web target group (Task 2).

---

### Task 1: Configurable CORS origins

**Files:**
- Create: `apps/api/src/shared/cors/get-cors-origin.ts`, `apps/api/src/shared/cors/get-cors-origin.spec.ts`
- Modify: `apps/api/src/main.ts` (the `cors.origin` option), `apps/api/.env.example`

**Interfaces:**
- Produces: `getCorsOrigin(raw: string | undefined): '*' | (string | RegExp)[]`; env var `CORS_ALLOWED_ORIGINS`, comma-separated. In an entry, `*` matches `[a-z0-9-]+` (never a dot); such entries become anchored RegExps with everything else escaped.

- [ ] **Step 1: Write the failing test**

```ts
import { getCorsOrigin } from './get-cors-origin';

const HML = 'https://hml.docera.kairala.com.br';
const PREVIEW = 'https://codebase-*-kairala.vercel.app';

const allows = (origin: string) =>
  (getCorsOrigin(`${HML},${PREVIEW}`) as (string | RegExp)[]).some((rule) =>
    typeof rule === 'string' ? rule === origin : rule.test(origin),
  );

describe('getCorsOrigin', () => {
  it('allows any origin when unset or empty', () => {
    expect(getCorsOrigin(undefined)).toBe('*');
    expect(getCorsOrigin('  ')).toBe('*');
  });

  it('ignores spaces and trailing commas', () => {
    expect(getCorsOrigin(` ${HML} , `)).toEqual([HML]);
  });

  it('allows the hml domain and preview links', () => {
    expect(allows(HML)).toBe(true);
    expect(allows('https://codebase-git-feat-x-kairala.vercel.app')).toBe(true);
  });

  it('rejects look-alike origins', () => {
    expect(allows(`${HML}.evil.com`)).toBe(false);
    expect(allows('https://codebase-a.evil.com-kairala.vercel.app')).toBe(false);
    expect(allows('https://codebase-abc-kairala.vercel.app.evil.com')).toBe(false);
  });
});
```

- [ ] **Step 2:** In `apps/api`, run `pnpm test get-cors-origin` (needs the test Postgres; start it with docker compose). Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `getCorsOrigin`, and use `origin: getCorsOrigin(process.env.CORS_ALLOWED_ORIGINS)` in `main.ts`. Add the variable, empty, to `.env.example`.
- [ ] **Step 4:** `pnpm test get-cors-origin` passes; `pnpm build` succeeds.
- [ ] **Step 5:** Commit `feat(api): configurable CORS origins`.

### Task 2: hml Terraform without the web service

**Files:**
- Modify: `terraform/modules/alb/{main,variables,outputs}.tf`
- Modify: `terraform/environments/hml/{main,variables,outputs}.tf`, `terraform.tfvars`

**Interfaces:**
- Consumes: `CORS_ALLOWED_ORIGINS` from Task 1.
- Produces: ALB module variable `enable_web` (bool, default `true`).

- [ ] **Step 1:** In the ALB module, put `count = var.enable_web ? 1 : 0` on `aws_lb_target_group.web`. Add `moved { from = aws_lb_target_group.web  to = aws_lb_target_group.web[0] }` (as a multi-line block) so prd keeps its resource. The HTTPS listener's default target is the web group when enabled, else the API group. Output `web_target_group_arn` is `null` when disabled.
- [ ] **Step 2:** In hml `main.tf`, pass `enable_web = false`; delete modules `web_task_definition`, `web_service`, `web_autoscaling`.
- [ ] **Step 3:** Delete the `web_*` variables, their tfvars lines, and outputs `web_service_name`, `web_task_definition_arn`, `web_log_group`. Keep `ecr_web_repository_url`. Point `application_url` at `https://hml.docera.kairala.com.br`. Remove any other reference to the deleted modules.
- [ ] **Step 4:** Add to the API task `environment_variables`: `CORS_ALLOWED_ORIGINS = "https://hml.docera.kairala.com.br,https://codebase-*-kairala.vercel.app"`.
- [ ] **Step 5:** Set the cron `api_base_url` to `https://api.hml.docera.kairala.com.br/api`, and `cors_allowed_origins` to the same two origins as Step 4. Leave `acm_certificate_arn` with a comment that it must be replaced by the certificate for `api.hml.docera.kairala.com.br` (Task 4).
- [ ] **Step 6:** Copy `terraform/` without `.terraform` and `*.tfvars` to the scratchpad; in both `environments/hml` and `environments/prd` of the copy run `terraform init -backend=false` and `terraform validate`. Expected: "Success!" twice. Run `terraform fmt -check` on the edited files.
- [ ] **Step 7:** Commit `chore(terraform): remove hml web service`. Check `git status` first; do not add an untracked tfvars.

### Task 3: Build settings and CI

**Files:**
- Modify: `apps/web/package.json`, `.github/workflows/docker-build.yml`
- Delete: `apps/web/package-lock.json`

- [ ] **Step 1:** Add `"engines": { "node": "22.x" }` to `apps/web/package.json`; delete the npm lockfile.
- [ ] **Step 2:** Remove the "Build Web" steps from `build-validation` and `build-and-push`, and the Web line from the summary.
- [ ] **Step 3:** Run `pnpm install --frozen-lockfile` and `pnpm --filter web build`. Expected: both succeed with no lockfile change.
- [ ] **Step 4:** Commit `ci: deploy web through Vercel`.

### Task 4: Vercel settings and owner handoff

**Files:**
- Create: `docs/hml-setup.md`

- [ ] **Step 1:** For `production` and `preview` in `kairala/codebase`, add with `vercel env add`: `ENABLE_EXPERIMENTAL_COREPACK=1`, `NEXT_PUBLIC_API_URL=https://api.hml.docera.kairala.com.br/api`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (the `pk_test_` value in git history of hml `main.tf`). Do not commit `.vercel/`.
- [ ] **Step 2:** Run `vercel domains add hml.docera.kairala.com.br codebase --scope kairala` and record the DNS record it asks for.
- [ ] **Step 3:** Write `docs/hml-setup.md` with the spec's manual steps in order: ACM certificate in `us-east-1` and its ARN into tfvars; GoDaddy records (Vercel's, certificate validation, `api.hml` CNAME to `alb_dns_name`); RabbitMQ; API secret keys (every `name` in the API task's `secrets` list); Stripe test webhook (path taken from the API's webhook controller).
- [ ] **Step 4:** Commit `docs: hml setup steps`.
- [ ] **Step 5:** Ask the owner before pushing. After the push, `vercel ls codebase --scope kairala` shows the branch preview as Ready. If it errors, read `vercel inspect <url> --logs`.

The spec's "done when" checks (hml domain loads, login and upload work) run after the owner finishes the manual steps and merges to `main`.
