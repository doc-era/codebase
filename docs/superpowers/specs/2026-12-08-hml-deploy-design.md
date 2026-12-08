# hml: one pipeline deploys API and web on push to dev

## Intent
A push to `dev` releases the API and the web app together. Today only a git tag publishes images,
and updating the running API is manual.

## Goals / non-goals
- Push to `dev`: tests, images, migrations, API, then web. Any failure stops the later steps.
- Also runnable by hand (`workflow_dispatch`) to retry a release.
- Not in scope: production. Tags no longer trigger anything.

## Approaches
- **A. Vercel deploys on its own.** Simplest, but the web goes live before the API, even if the API fails.
- **B. GitHub Actions deploys both (chosen).** One ordered run; needs a Vercel token in GitHub.

## Design
- **Tests:** the existing 4 shards. Pull requests behave as today.
- **Images:** API and migrations, tagged `hml-<commit sha>`.
- **Migrations:** register a revision of `docera-hml-migrations` with the new image, run it once with the
  API service's network settings, and require exit code 0.
- **API:** register a revision of the latest `docera-hml-api` definition with the new image (so Terraform
  changes to settings are picked up), update the service, wait until stable, and confirm it is running
  that revision.
- **Web:** `vercel deploy --target=hml`. `apps/web/vercel.json` turns off Vercel's own deploys for `dev`.
- **Ordering:** pushes queue; a running release is never cancelled.
- **Terraform:** the GitHub role gains the ECS permissions above, and `iam:PassRole` limited to the two
  ECS roles. The API service rolls back a release that cannot start (my call).

## Constraints
- The old API serves while migrations run, and the old web runs until the end, so schema and API
  changes must work with the previous version.

## Owner steps
- `terraform apply` for the new permissions.
- Create a Vercel token and add it as the GitHub secret `VERCEL_TOKEN`.
