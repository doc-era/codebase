# hml Deploy on Push to dev Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A push to `dev` releases migrations, API and web to hml, in that order.

**Architecture:** The existing workflow publishes images, then a shell script rolls ECS forward, then the Vercel CLI deploys the web. The script holds the logic so it can be tested without AWS.

**Tech Stack:** GitHub Actions, bash + jq + AWS CLI, Terraform, Vercel CLI.

**Spec:** `docs/superpowers/specs/2026-12-08-hml-deploy-design.md`

## Global Constraints

- Branch `ci/hml-deploy`, pull request to `dev`. No production changes. Never run `terraform apply`.
- Cluster `docera-hml-cluster`, service `docera-hml-api`, migrations family `docera-hml-migrations`.
- Image tag `hml-<commit sha>`; repositories `docera-api`, `docera-api-migrations`.
- Vercel: org `team_XbySDS4yHmm1gDutH6HgxbGP`, project `prj_gGVAFADVmX7N3ffjohuECZCQocE1`, target `hml`, secret `VERCEL_TOKEN`.
- Do not run the whole API test suite locally.

## Review Focus

- A migration that fails, or a migration task that never starts (no exit code), stops the release before the API changes.
- A rolled-back API release fails the run, even though the service reports "stable".
- A manual run from a branch other than `dev` deploys nothing.
- A pull request never reaches AWS or Vercel.
- A second push during a release waits; it does not cancel the running one.

---

### Task 1: ECS release script

**Files:**
- Create: `scripts/ci/deploy-ecs.sh`, `scripts/ci/deploy-ecs.test.sh` (both executable)

**Interfaces:**
- Produces: `scripts/ci/deploy-ecs.sh`, reading env `CLUSTER`, `SERVICE`, `MIGRATIONS_FAMILY`, `API_IMAGE`, `MIGRATIONS_IMAGE` (all required) and the usual AWS credentials. Exit 0 only when migrations exited 0 and the service runs the new revision.

- [ ] **Step 1: Write the failing test.** `deploy-ecs.test.sh` puts a stub `aws` first on `PATH` that logs each call to a file and answers from env switches `FAKE_EXIT_CODE` (default `0`, or `None`) and `FAKE_ROLLBACK`. Cases and assertions:
  - success: exit 0; calls in order `register-task-definition` (migrations), `run-task`, `register-task-definition` (API), `update-service`; registered JSON has the new image and no `taskDefinitionArn`/`revision`/`status`.
  - `FAKE_EXIT_CODE=1`: non-zero; no `update-service`.
  - `FAKE_EXIT_CODE=None`: non-zero; no `update-service`.
  - `FAKE_ROLLBACK=1` (service ends on the old revision): non-zero.
  - missing `API_IMAGE`: non-zero; no `aws` calls.
- [ ] **Step 2:** `bash scripts/ci/deploy-ecs.test.sh` fails because the script is missing.
- [ ] **Step 3:** Write the script (`set -euo pipefail`). Register from `describe-task-definition` of the family (latest revision), replacing `containerDefinitions[0].image` and dropping read-only fields. Run the migration with the service's `networkConfiguration` and `launchType FARGATE`; `wait tasks-stopped`; require container exit code `0`. Then `update-service`, `wait services-stable`, and compare the service's `taskDefinition` with the new ARN.
- [ ] **Step 4:** The test passes all cases.
- [ ] **Step 5:** Commit `ci: add ECS release script`.

### Task 2: Terraform permissions, rollback, image cleanup

**Files:**
- Modify: `terraform/modules/github-oidc/{main,variables}.tf`, `terraform/modules/ecs-service/{main,variables}.tf`, `terraform/modules/ecr/main.tf`, `terraform/environments/hml/main.tf`

**Interfaces:**
- Produces: `github-oidc` variable `deploy` (`object({cluster_name=string, service_name=string, migrations_family=string, pass_role_arns=list(string)})`, default `null`); `ecs-service` variable `enable_rollback` (bool, default `false`).

- [ ] **Step 1:** When `deploy` is set, add a role policy: `ecs:DescribeTaskDefinition` and `ecs:RegisterTaskDefinition` on `*`; `ecs:RunTask` on the migrations family ARN (`:*`); `ecs:DescribeTasks` on the cluster's tasks; `ecs:DescribeServices` and `ecs:UpdateService` on the service ARN; `iam:PassRole` on `pass_role_arns` only, conditioned on `iam:PassedToService = ecs-tasks.amazonaws.com`.
- [ ] **Step 2:** `enable_rollback` adds `deployment_circuit_breaker { enable = true, rollback = true }`.
- [ ] **Step 3:** In hml pass `deploy` (pass roles: `module.iam_ecs.task_execution_role_arn`, `api_task_role_arn`) and `enable_rollback = true` on `api_service`.
- [ ] **Step 4:** The ECR "Keep last 10 images" rule lists three prefixes, which AWS treats as "has all of them", so nothing expires. Set `tagPrefixList = ["hml-"]`.
- [ ] **Step 5:** In a scratchpad copy without `.terraform` and tfvars: `terraform validate` succeeds for hml and prd; `terraform fmt -check` passes on edited files.
- [ ] **Step 6:** Commit `chore(terraform): let GitHub Actions release hml`.

### Task 3: Workflow, Vercel setting, docs

**Files:**
- Modify: `.github/workflows/docker-build.yml`, `.github/workflows/README.md`, `docs/hml-setup.md`
- Create: `apps/web/vercel.json`

**Interfaces:**
- Consumes: Task 1's script and env names.

- [ ] **Step 1:** Triggers: `pull_request` to `dev` and `main` (as now), `push` to `dev`, `workflow_dispatch`. Remove the tag trigger. `setup` outputs `deploy=true` only when `github.ref == refs/heads/dev` and the event is not a pull request; tag `hml-${{ github.sha }}`.
- [ ] **Step 2:** `build-validation` runs only on pull requests. `build-and-push` runs only when `deploy`.
- [ ] **Step 3:** Add `deploy-api` (needs `build-and-push`; OIDC credentials; runs the script) and `deploy-web` (needs `deploy-api`; `npx vercel@62 deploy --target=hml --yes --token "$VERCEL_TOKEN"` from the repo root with `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`). Add a script test step to `test-api` shard 1. Check the pinned CLI major exists with `npm view vercel version` and use the current one.
- [ ] **Step 4:** `apps/web/vercel.json`: `{ "git": { "deploymentEnabled": { "dev": false } } }`.
- [ ] **Step 5:** In `docs/hml-setup.md` replace the tag-based step 6 and the "each push" wording with: `terraform apply`, GitHub secrets `AWS_OIDC_ROLE_ARN` and `VERCEL_TOKEN`, then push to `dev` or run the workflow by hand. Replace the workflow README's tag instructions.
- [ ] **Step 6:** Parse the workflow with ruby YAML; run `actionlint` if installed; `bash scripts/ci/deploy-ecs.test.sh` passes.
- [ ] **Step 7:** Commit `ci: deploy hml on push to dev`, push, open the pull request to `dev`.

The first real release can only be checked after the owner's steps and a merge.
