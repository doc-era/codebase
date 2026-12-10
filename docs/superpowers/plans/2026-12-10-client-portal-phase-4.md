# Portal do cliente — Phase 4 (tasks, reminders, Início) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Firms assign tasks with due dates (optionally repeating and with a document) to a client; the client sees and completes them in the portal, gets email reminders 3 days before, 1 day before and on the day, and lands on an Início page listing everything pending.

**Architecture:** New org-scoped `customer_tasks` table plus a `customer_task_reminders_sent` dedup table. Firm-side use cases under the customers module (same shape as phase 2 document requests); portal routes under `/portal/tasks`; a new daily scheduled job (EventBridge → `/scheduled-jobs/*` → RabbitMQ → `@ExclusiveJob` consumer) sends reminders and rolls repeating tasks forward. Portal Início composes the existing portal endpoints.

**Tech Stack:** NestJS 11, sequelize-typescript, PostgreSQL, Jest (real DB), Next.js 15 (apps/web, apps/portal), React Query, Terraform (EventBridge schedule).

**Spec:** `docs/superpowers/specs/2026-12-09-client-portal-design.md` — "Phase 4 — tasks" and "Phase 4 decisions (2026-12-10)"; "Anti-goals"; "Testing".

**Design canvas:** https://claude.ai/artifact/7Hjmvm8MBYGjCMvgw665L3 — "Início" and "Tarefas (fase 4)" (the canvas's reminder-settings panel is out of scope for v1).

## Status (keep current — next session starts here)

Branch: `feat/client-portal-tasks` (from `dev` after #90). Execution: subagent-driven.
Update this block and the task checkboxes in the same commit as each task's work.

- Done: spec decisions for phase 4; this plan; Tasks 1-8: Task 1 (`c32dc18`, `a17b171`), Task 2 (`c71e8eb`, `ca1929b`), Task 3 (`ada90cf`, `831974c`), Task 4 (`6639d92`), Task 5 (`85d487a`, `03acba3`), Task 6 (`e4f8ae3`, `6c38bcb`), Task 7 (`73c613b`, `0573223`, `3dc7b72`), Task 8 (docs, this commit).
- Final whole-branch review done; fix wave (reminders re-armed on due-date change, reminders and new-task email only for clients who can open the portal, reminder re-check under lock, confirm copy, docs) committed as the commit(s) after this status update.
- Next: user validation, then PR to `dev`.
- Leftovers (dev DB): seeded tasks (`d5695c3a-...`, `716db42c-...` + successors, `cb4be6b3-...`), request `6b9bb141-...`, signature request `a8000000-...0031` expiry moved.
- Blockers / open questions: none.

## Global Constraints

- Everything from phases 1–3 still binds: pt-BR copy, Doc Era UI, org routes `JwtAuthGuard` + `OrganizationPermissionsGuard` + `CustomerProductGuard` + `@RequireOrgPermission('customers.portal_share')`, portal routes `@PortalRoute()` + `@UseGuards(PortalAuthGuard)` scoped by session `organizationId` + `customerId`, invisible → 404, schema via new migrations, `schema-drift.spec.ts`, real-DB specs, audit-routes entries for every write route, org and portal route sweeps.
- Full API run before trusting CI: `cd apps/api && S3_ENDPOINT=http://127.0.0.1:9 S3_PUBLIC_ENDPOINT=http://127.0.0.1:9 NODE_OPTIONS=--max-old-space-size=4096 npx jest --maxWorkers=2`.
- Dates: `due_date` is `DATEONLY` (`'YYYY-MM-DD'`); "today" = São Paulo day via `calendarDate(new Date(), APP_TIME_ZONE)` from `apps/api/src/shared/utils/calendar-date.ts` — in use cases AND the reminder job. Display dates with `T12:00:00` (no UTC day shift).
- Task status set: `open | done | cancelled` (varchar + CHECK). Recurrence set: `none | monthly | quarterly | yearly`. Overdue is computed: `status = open AND due_date < today`.
- Reminder kinds: `days_3`, `days_1`, `due_day` — sent only when `due_date - today` is exactly 3, 1 or 0; only to clients with an active portal account in an org with the portal on and the org active.
- Copy: firm section "Tarefas do cliente"; portal nav "Tarefas" and page "Início"; overdue badge "Atrasada"; emails "<org>: nova tarefa" and "<org>: lembrete — <título> vence <em 3 dias|amanhã|hoje>".

## Review Focus

1. **A client completing another client's task** (same org or other org) → 404, nothing changes, no next task created. Tests in Task 4.
2. **Repeating task completed twice / concurrently, or completed after the job already rolled it** → exactly one next task. Tests in Tasks 3–5.
3. **Month-end recurrence** (31/01 monthly → 28/02, 29/02 in leap years; 30/11 quarterly → 28/02) and a series continuing from the clamped date (28/02 → 28/03, not 31/03 — decide and pin). Tests in Task 2.
4. **Reminder job rerun the same day, or clocks around midnight UTC** → no duplicate emails; "today" is the São Paulo day. Tests in Task 5.
5. **Attaching a document that isn't the client's** (other client, other org, trashed) → 400 "Escolha um documento do cliente"; attaching a valid one shares it in the portal. Tests in Task 3.

---

### Task 1: Schema and models

**Files:**
- Create: `apps/api/db/migrations/20261214100000-customer-tasks.js`
- Create: `apps/api/src/database/models/customer-task.model.ts`, `customer-task-reminder-sent.model.ts`; register them where the other models are registered (the models index used by `createTestModuleBuilder`)
- Create: `apps/api/tests/factories/customerTask.factory.ts`

**Interfaces:**
- Produces table `customer_tasks`: `id`, `organization_id` (FK orgs CASCADE), `customer_id` (FK customers CASCADE), `title` VARCHAR(200) NOT NULL, `description` TEXT, `due_date` DATEONLY NOT NULL, `recurrence` VARCHAR(20) NOT NULL DEFAULT `'none'` (CHECK in the 4 values), `status` VARCHAR(20) NOT NULL DEFAULT `'open'` (CHECK in the 3 values), `document_id` UUID NULL (FK documents SET NULL), `series_id` UUID NOT NULL (the first task's id; a new series sets it to its own id), `next_task_id` UUID NULL UNIQUE (FK customer_tasks SET NULL), `completed_at`, `completed_by_member_id` (FK organization_members SET NULL), `completed_by_customer_account_id` (FK customer_accounts RESTRICT), `cancelled_at`, `created_by_member_id` NOT NULL (FK organization_members), `created_at`, `updated_at`. CHECK `customer_tasks_completed_by_chk`: `status <> 'done' OR (completed_by_member_id IS NULL) <> (completed_by_customer_account_id IS NULL)`. Indexes `(organization_id, customer_id, status, due_date)` and `(status, due_date)`.
- Produces table `customer_task_reminders_sent`: `id`, `customer_task_id` (FK CASCADE), `kind` VARCHAR(20) NOT NULL (CHECK in the 3 kinds), `sent_at` timestamptz NOT NULL, timestamps; UNIQUE `(customer_task_id, kind)`.
- Produces models `CustomerTask` (enums `CustomerTaskStatus`, `CustomerTaskRecurrence`) and `CustomerTaskReminderSent` (enum `CustomerTaskReminderKind`).
- Verify the Postgres `notification_type_enum` already contains `task_completed`; if not, add it in this migration outside the transaction.

- [x] **Step 1:** Migration + models + factory; migrate down/up on the test DB; `schema-drift.spec.ts` PASS; a spec asserting the completed-by CHECK and the reminder unique index reject bad rows (assert constraint names). **Step 2: Commit** `feat(customers): schema for client tasks`.

### Task 2: Date helpers for tasks

**Files:**
- Create: `apps/api/src/modules/organizations/modules/customers/services/task-dates.ts` (+ `.spec.ts`)

**Interfaces:**
- Produces: `nextDueDate(dueDate: string, recurrence: Exclude<CustomerTaskRecurrence,'none'>, anchorDay?: number): string` — adds 1, 3 or 12 months; when the target month is shorter, clamps to its last day; `anchorDay` (the series' original day of month, from the first task) restores the intended day when possible, so 31/01 → 28/02 → 31/03. `todayForTasks(now?: Date): string` (São Paulo `YYYY-MM-DD`). `daysUntil(dueDate: string, today: string): number`. `isOverdue(task: { status; dueDate }, today: string): boolean`.

- [x] **Step 1: Failing tests** with exact values: `nextDueDate('2027-01-31','monthly',31)` → `'2027-02-28'`; `nextDueDate('2027-02-28','monthly',31)` → `'2027-03-31'`; `nextDueDate('2028-01-31','monthly',31)` → `'2028-02-29'`; `nextDueDate('2026-11-30','quarterly',30)` → `'2027-02-28'`; `nextDueDate('2027-12-15','yearly',15)` → `'2028-12-15'`; `nextDueDate('2028-02-29','yearly',29)` → `'2029-02-28'`; `todayForTasks(new Date('2026-12-11T02:30:00Z'))` → `'2026-12-10'`; `daysUntil('2026-12-13','2026-12-10')` → `3`; `isOverdue({status:'open',dueDate:'2026-12-09'},'2026-12-10')` → `true`, done → `false`.
- [ ] **Step 2:** Implement (no Date arithmetic in local time; work on Y/M/D integers). **Step 3:** PASS. **Step 4: Commit** `feat(customers): task date helpers`.

### Task 3: Firm-side tasks API and the "nova tarefa" email

**Files:**
- Create: `.../customers/controllers/portal/customer-tasks.controller.ts`; `.../customers/useCases/portal/tasks/{create,list,update,cancel,complete}-customer-task.useCase.ts`, `customer-task.shared.ts` (+ specs); DTOs `.../dto/portal/{create,update}-customer-task.dto.ts`
- Create: `apps/api/src/modules/email/emails/portalTaskCreated.useCase.ts` + `templates/portal-task-created/{html.hbs,text.txt}` (+ template spec); register in `email.module.ts` providers/exports and `tests/mocks/email.mockModule.ts`
- Modify: `customers.module.ts`, `src/modules/audit/audit-routes.ts`, org-guard route sweep if needed

**Interfaces:**
- Base `organizations/:orgId/customers/:customerId/tasks`, all `customers.portal_share`: `POST /` `{ title (1–200), description? (≤2000), dueDate 'YYYY-MM-DD' (today or later), recurrence? (default 'none'), documentId? }`; `GET /?status=open|done|cancelled`; `PATCH /:taskId` (open tasks only) `{ title?, description?, dueDate?, recurrence?, documentId? (null clears) }`; `POST /:taskId/cancel` (open only; ends the series); `POST /:taskId/complete` (open only; member completion; creates the next task for repeating ones).
- List item: `{ id, title, description, dueDate, recurrence, status, overdue, document: {id,name}|null, completedAt, completedBy: { type: 'member'|'customer', name }|null, createdAt, seriesId, nextTaskId }`; open first by due date, then done/cancelled newest first.
- Rules: portal enabled (`assertPortalEnabled`); the client must have an **active** portal account (400 "O cliente ainda não tem acesso ao portal"); `documentId` must be linked to this client in `customer_documents` and live, and the member must have access (`CheckDocumentAccessUseCase`) — else 400 "Escolha um documento do cliente"; attaching shares it (call `ShareCustomerDocumentUseCase` with the transaction if not already visible). New series: `series_id = id`. Wrong state → 409 "Esta tarefa não está mais em aberto". Lock the task row on update/cancel/complete. Completing a repeating task creates the next one (same title/description/document/recurrence, `series_id` kept, due date from Task 2 with the series' anchor day = day of the series' first task) and sets `next_task_id` — only if `next_task_id` is null. Audit every write (resource CUSTOMER, details `{ task: 'created'|'updated'|'cancelled'|'completed', taskId, title }`).
- Email after commit (failures logged): subject "<org>: nova tarefa", link `buildPortalUrl(slug, '/tarefas')`, with the due date (dd/mm/aaaa) and description.
- Produces a shared `createNextTaskIfRepeating(task, transaction): Promise<CustomerTask | null>` in `customer-task.shared.ts` (used by Tasks 4 and 5).

- [x] **Step 1: Failing tests** for every rule above incl. Review Focus #2 (complete twice → one next task; concurrent completes → one) and #5 (document of another client / other org / trashed → 400; valid → shared in portal), other-org/other-client task id → 404, emails (MockEmailModule) with the right link.
- [x] **Step 2: Implement. Step 3:** Run customers specs + org-guard sweep + audit-routes → PASS. **Step 4: Commit** `feat(customers): client tasks (firm side)`.

### Task 4: Portal tasks API

**Files:**
- Create: `apps/api/src/modules/portal/tasks/{portal-tasks.controller.ts, list-portal-tasks.useCase.ts, complete-portal-task.useCase.ts, portal-task-access.ts}` (+ specs)
- Modify: `portal.module.ts`, `audit-routes.ts`, portal route sweep; web `apps/web/src/lib/notifications.ts` (`TASK_COMPLETED` links to `/dashboard/${orgId}/customers/${metadata.customerId}` when `metadata.customerId` is present)

**Interfaces:**
- `findPortalTaskOrFail(session, taskId, transaction?)` — org + customer, status ≠ cancelled; lock when given a transaction; else 404 "Tarefa não encontrada".
- `GET /portal/tasks` → `{ items: Array<{ id, title, description, dueDate, recurrence, status: 'open'|'done', overdue, document: {id,name}|null, completedAt }> }` — open first by due date, then done newest first (last 90 days of done). `document` only when visible in the portal for this client (else null).
- `POST /portal/tasks/:taskId/complete` → `{ status: 'done' }`: open only (409 "Esta tarefa não está mais em aberto"), `completed_by_customer_account_id = session.accountId`, creates the next repeating task via `createNextTaskIfRepeating`, audit with `customerAccountId`; after commit, in-app `TASK_COMPLETED` notification to every member with `customers.portal_share` (`listMemberIdsWithPermission`; dedup key `task-completed:<taskId>:<memberId>`; title "<cliente> concluiu uma tarefa", description = task title, metadata `{ customerId, taskId }`).

- [x] **Step 1: Failing tests** incl. Review Focus #1 (other client / other org → 404, no change, no next task), repeating completion creates one next task, document hidden when not visible, notification recipients (permission holders only). **Step 2: Implement. Step 3:** Run portal specs + sweeps + audit-routes → PASS. **Step 4: Commit** `feat(portal): tasks`.

### Task 5: Daily reminder job

**Files:**
- Create: `apps/api/src/modules/organizations/modules/customers/tasks/send-customer-task-reminders.task.ts` (+ spec)
- Create: `apps/api/src/modules/scheduled-jobs/publishers/trigger-send-customer-task-reminders.publisher.ts`, `consumers/send-customer-task-reminders.consumer.ts`; modify `scheduled-jobs.controller.ts` (`POST /scheduled-jobs/send-customer-task-reminders`), `scheduled-jobs.module.ts`, `consumers/cron-consumers.spec.ts` (`jobs` entry), `events/consumer-wiring.spec.ts` if it lists handlers
- Create: `apps/api/src/modules/email/emails/portalTaskReminder.useCase.ts` + `templates/portal-task-reminder/` (+ template spec; register in the three places)
- Modify: `terraform/environments/{hml,prd}/main.tf` (schedule `cron(0 11 * * ? *)` = 08:00 São Paulo, same module as `send-signature-reminders`), `documentation/CRON_JOBS_EVENTBRIDGE.md`

**Interfaces:**
- `SendCustomerTaskRemindersTask.handleCron(now = new Date()): Promise<{ sent: number; rolled: number }>`:
  1. `today = todayForTasks(now)`.
  2. Roll forward: open repeating tasks with `due_date < today` and `next_task_id IS NULL` → `createNextTaskIfRepeating` (each in its own transaction with the row locked).
  3. Reminders: open tasks with `due_date` in `{today, today+1, today+3}`, org active, portal enabled, client with an active account → kind by `daysUntil` (3 → `days_3`, 1 → `days_1`, 0 → `due_day`); per task: transaction → insert `customer_task_reminders_sent (task, kind, sent_at)` → send email → commit; unique violation → rollback and skip. Email subject "<org>: lembrete — <título> vence <em 3 dias|amanhã|hoje>", link `/tarefas`.
  Batch in pages of 200; one task's failure is logged and skipped; rethrow at the end if any failed (consumer → retry/DLQ).

- [x] **Step 1: Failing tests**: Review Focus #4 (run twice same day → one email per kind; `now = 2026-12-11T02:30Z` treats the São Paulo day 2026-12-10), exact kinds for due in 3/1/0 days and none for 2 days, no email without an active account / portal off / done task, overdue repeating task rolled once (rerun → no second next task), a completed-by-client roll from Task 4 isn't duplicated. Cron consumer entry gets the 4 standard tests.
- [x] **Step 2: Implement. Step 3:** Run customers + scheduled-jobs + events specs → PASS. **Step 4: Commit** `feat(customers): daily task reminders and repeating tasks`.

### Task 6: Web — "Tarefas do cliente" on the client page

**Files:**
- Create: `apps/web/src/components/customers/CustomerDetailsPanel/CustomerTasksSection.tsx`, `apps/web/src/components/customers/CustomerTaskDialog.tsx` (create + edit), hooks `apps/web/src/hooks/api/customers/use-customer-tasks.query.tsx` + mutations
- Modify: `CustomerDetailsPanel/index.tsx` (mount after document requests when `portalEnabled`)

**Interfaces:**
- Consumes Task 3 routes. Same section pattern as `CustomerDocumentRequestsSection.tsx` (permission gate, access reason by portal status, confirm dialogs, badges from `@/components/de`).

- [x] **Step 1:** Section: table (Tarefa — title + "Repete todo mês/trimestre/ano" caption; Prazo — date with "Atrasada" badge when overdue; Status — Em aberto / Concluída (by "<cliente> (portal)" or member name) / Cancelada; Documento — link; actions: Editar, Marcar como concluída (confirm), Cancelar (confirm; for repeating tasks the copy says "Cancelar encerra a repetição")). Dialog fields: Título, Descrição, Prazo (min today in São Paulo), Repetição (Não repete / Mensal / Trimestral / Anual), Documento (select from the client's documents, optional).
- [x] **Step 2: Verify** `pnpm --filter web exec tsc --noEmit`, `pnpm --filter web lint`. **Step 3: Commit** `feat(web): client tasks`.

### Task 7: Portal — Tarefas and Início

**Files:**
- Create: `apps/portal/src/app/(app)/tarefas/page.tsx`, `apps/portal/src/app/(app)/inicio/page.tsx` (or make `app/page.tsx` the Início page inside the `(app)` layout — pick the one that keeps the header/auth), `apps/portal/src/hooks/use-portal-tasks.ts`
- Modify: `apps/portal/src/app/page.tsx` (Início instead of redirect), `components/portal-header.tsx` (NAV: Início, Documentos, Tarefas, Solicitações, Assinaturas; Tarefas badge = open tasks due within 3 days or overdue; logo → Início), login redirect target stays `/`

**Interfaces:**
- Consumes Task 4 routes + existing `/requests`, `/signatures`, `/documents?limit=3`.

- [x] **Step 1:** Tarefas page per the canvas: "Em aberto" (overdue first with "Atrasada" danger badge, then upcoming with "Vence em N dias"/"Vence hoje"/"Vence amanhã"; repeat caption; document link; primary "Marcar como concluída" with a confirm), "Concluídas" (last 90 days). Empty state "Nenhuma tarefa no momento.".
- [x] **Step 2:** Início: greeting "Olá, <nome>", a line "Você tem N pendências com <escritório>." and one "Pendências" list merging overdue/upcoming tasks, pending document requests and signatures awaiting the client (each row: type, title, due/badge, action button to its page), ordered by date (overdue first); "Documentos recentes" (3); empty state "Tudo em dia. Nenhuma pendência." Phones: stacked cards. Server messages verbatim; 409 on complete → refresh.
- [x] **Step 3: Verify** tsc + lint; headless at 1280/390 on the local stack (rebuild the API image + migrations first): Início lists a task, a request and a signature; complete a repeating task → next one appears; overdue badge. **Step 4: Commit** `feat(portal): Tarefas and Início`.

### Task 8: Docs and wrap-up

**Files:**
- Modify: `documentation/portal/README.md` ("Fase 4"), this plan's Status block.

- [x] **Step 1:** Docs: tasks, recurrence rules (anchor day), reminders (kinds, schedule 08:00 São Paulo, dedup), Início, deploy (migration, EventBridge schedule in hml/prd terraform, `CRON_SECRET_KEY` already shared).
- [x] **Step 2:** Full API run (command in Global Constraints) + api/web/portal tsc + lint green. **Step 3: Commit** `docs(portal): phase 4 notes`; then final whole-branch review per the execution skill.
