# hml: web app on Vercel

## Intent
New deployment, hml only. The web app runs on Vercel; API, database, storage and jobs stay on AWS.

## Goals / non-goals
- `hml.docera.kairala.com.br` serves `apps/web` from Vercel (project `kairala/codebase`).
- `api.hml.docera.kairala.com.br/api` serves the API from the AWS load balancer.
- Not in scope: production, `terraform/environments/prd` (its plan must not change).

## Approaches
- **A. API on its own subdomain (chosen).** Uploads and slow requests skip Vercel. Needs CORS rules.
- **B. Vercel forwards `/api`.** One origin, but all API traffic goes through Vercel's proxy and AWS still needs a hostname.

## Design

### Vercel
- Custom environment `hml` deploys `dev`. Production keeps tracking `main` and has no app variables yet.
  (Revised 2026-12-08. `dev` and `main` have diverged and need to be reconciled.)
- Root directory `apps/web` (already set). Node 22.x, matching `.nvmrc` (now 26.x).
- Env: `ENABLE_EXPERIMENTAL_COREPACK=1` (use pnpm 9), `NEXT_PUBLIC_API_URL`,
  `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (the test key from hml Terraform).
- Delete `apps/web/package-lock.json`; the repo uses pnpm.
- Domain: `hml.docera.kairala.com.br`.

### Terraform (hml)
- Remove the web task definition, service, autoscaling, variables and outputs.
- Shared ALB module gets a switch to omit the web target group, defaulting to today's behavior.
  Without web, the HTTPS listener forwards to the API.
- Point the cron jobs' API URL and the storage CORS origins at the new hosts.
- Use a new certificate for the API host.

### API
- Allowed origins come from an env var (any origin when unset). hml allows the hml domain
  and this project's preview links (`codebase-*-kairala.vercel.app`).

### CI
- Stop building and publishing the web image. The Dockerfile keeps only the web stage local Docker uses;
  the ECR repository stays.

## Manual steps (owner)
- GoDaddy records for both hosts and for certificate validation.
- Request the API certificate in AWS.
- Fill the API secret, including `FRONTEND_URL=https://hml.docera.kairala.com.br`. The Terraform
  placeholder omits several keys the API task reads (such as `FRONTEND_URL`, `FROM_EMAIL`, `RABBITMQ_URI`).
- Provide a RabbitMQ server; the hml Terraform does not create one.
- Register the Stripe test webhook on the new API URL.

## Done when
The Vercel build passes, the site loads on the hml domain, and login and a file upload work against the hml API.
