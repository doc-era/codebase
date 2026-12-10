# Portal do cliente — Phase 2 (folders, document requests and uploads) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Firms give client and serviço folders a predictable structure through templates, clients browse their shared documents by folder, and firms request documents that clients upload from the portal straight into the right folder.

**Architecture:** Folder templates are JSONB name lists on `customer_settings` and `service_flows`, applied create-only by the existing client-folder use cases and backfill. The portal gets a folder-aware listing computed from a recursive CTE over the client's folder subtree, pruned to folders holding shared documents. Document requests are a new org-scoped table; clients upload with presigned S3 PUTs and a "submit" call that validates each object (size, magic bytes) before creating documents attributed to the client's portal account.

**Tech Stack:** NestJS 11, sequelize-typescript, PostgreSQL, Jest (real DB), `@aws-sdk/s3-request-presigner`, Next.js 15 (apps/web, apps/portal), React Query, React Hook Form + Zod.

**Spec:** `docs/superpowers/specs/2026-12-09-client-portal-design.md` — "Phase 2 — folders, document requests and uploads" (plus "API layout", "Testing"). Phase 1 plan (`2026-12-09-client-portal-phase-1.md`) for the conventions it established.

**Design canvas:** https://claude.ai/artifact/7Hjmvm8MBYGjCMvgw665L3 — "Solicitações (fase 2)" and "Enviar documento solicitado" (celular) are the target look for Tasks 9–10.

## Status (keep current — next session starts here)

Branch: `feat/client-portal`. Execution: subagent-driven.
Update this block and the task checkboxes in the same commit as each task's work.

- Done: spec updated for phase 2; this plan; Tasks 1-11. Task 1 (`fa74a33`, folder templates: schema, normalization, settings and service flow APIs); Task 2 (`ad1c300`, `1edd32b`: templates applied on folder creation and on demand: `POST customer-settings/apply-folder-templates`); Task 3 (`19d015b`, `afe779b`: web editors for folder templates); Task 4 (`b484bd1`, `70b2b9c`: portal API: browse shared documents by folder); Task 5 (`e9df6c4`, portal UI: folders in Documentos); Task 6 (`42eac7e`, `9c68168`: schema for document requests and client-attributed uploads; creators are `{ type: 'user', ... } | { type: 'customer', id, customerId, name: '<cliente> (portal)' }`); Task 7 (`98cf9bc`, org side document requests API and emails); Task 8 (`f3681a7`, `6ac1a6c`; portal API: requests, presigned `upload-url`, validating `submit`); Task 9 (`9d82a81`, `de6e9a3`; web: request management UI); Task 10 (`2a081d5`, `23543b6`; portal UI: `/solicitacoes`, direct-to-S3 uploads; local MinIO accepts the PUT, no compose change); Task 11 (`653152b`, `docs(portal): phase 2 deploy notes`: terraform lifecycle rule for pending uploads (prefix + tag), portal PUT CORS variable, `s3:PutObjectTagging` in the API IAM policy, README "Fase 2" section and checklist).
- Done: final whole-branch review; final review fix wave (`c260b20`, `fix(portal): final review fix wave`: client filenames forced to the checked type's extension, neutral quota error for the client + firm notification, rejected/cancelled requests unlink the serviço step's expected document, request target folder re-checked against the client's folder, retag-before-commit comment, README rolling-deploy and CORS notes).
- PR: https://github.com/doc-era/codebase/pull/88 (feat/client-portal → dev, opened 2026-12-10).
- Next: user validation: click through firm accept/reject in the web UI; decide the AUTO_ON_UPLOAD approval policy for client uploads; delete the dev test requests "[teste T10]" x2 and "[teste T10b]".
- Known leftovers: dev DB has test requests "[teste T10]" x2 and "[teste T10b]" for customer 19054f3d; firm-side accept/reject not clicked through in the web UI yet.
- Blockers / open questions: none.

- Follow-ups (not blocking; from task + final reviews):
  - Product calls for the user: AUTO_ON_UPLOAD approval policies skip client uploads; allow cancelling a `submitted` request; department-scoped request notifications; quota notification uses `system_announcement` (no link).
  - Hardening: strip bidi/C1 chars from client filenames; serve text/xml client files as attachment in the firm viewer; portal folder index loads all shared links per call (fine until scale); `requestId` params without ParseUUIDPipe (malformed → 500); a replaced firm step link isn't restored when a client submission is rejected.
  - Tests: sibling-client request id in the same org (firm side); RESTRICT FK test only covers documents; editor unit tests (FolderTemplateEditor).
  - UX polish: portal Documentos Suspense fallback/border/layout shift; FolderPicker can't be cleared; Clientes settings Save may need a second click when only a pending folder name was typed (check in browser).
  - Infra: each expired pending upload leaves a delete marker; pending window is 1–2 days (S3 midnight rounding).

## Global Constraints

- All user-facing text pt-BR, sentence case, Doc Era components/tokens (`documentation/frontend/components-and-structure.md`; portal uses the `de-*` Tailwind utilities like phase 1).
- Org routes: `@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)` + `@RequireOrgPermission(...)`; every query scoped by `organizationId`; never trust a body/path id to belong to the org or client.
- Portal routes: `@PortalRoute()` + `@UseGuards(PortalAuthGuard)`, scoped by the session's `organizationId` + `customerId`; anything not visible to the client is a 404, never a 403.
- Schema only via new migrations in `apps/api/db/migrations/` (JS, transaction-wrapped); `src/database/schema-drift.spec.ts` must pass.
- Tests: `createTestModuleBuilder`, real DB; run touched specs; full suite `cd apps/api && NODE_OPTIONS=--max-old-space-size=4096 npx jest --maxWorkers=2` before the final review.
- Folder template names: trimmed, non-empty, ≤ 120 chars, no `/`, unique ignoring case, ≤ 20 per list. Templates are create-only (never rename/move/delete).
- Client uploads: PDF, JPG, PNG, DOC, DOCX, XLS, XLSX, CSV, TXT, XML; ≤ 50 MB per file (52 428 800 bytes); ≤ 20 files per submission; content checked by magic bytes; presigned PUT valid 15 minutes.
- Request status set: `pending | submitted | accepted | cancelled`. Rejection = back to `pending` with `rejection_reason`.
- Permissions: firm-side request management and review use `customers.portal_share`; folder templates use `settings.edit` (client) and `service-flows.update` / `service-flows.create` (serviço).

## Review Focus

1. **A client reaching another client's folder or request by id** (folder id of a sibling client in the same org, request id of another client) → 404, same body as a missing one. Tests in Tasks 4 and 8.
2. **A presigned key reused across requests or orgs** (client submits a key from another request, or a key outside `portal-uploads/<orgId>/<requestId>/`) → 400 and nothing created. Test in Task 8.
3. **A file whose declared type lies** (an `.exe` renamed `.pdf`, a PNG declared as PDF, an object larger than declared) → rejected at submit, object deleted, no document created. Test in Task 8.
4. **Template applied twice / name already present** (re-running "Aplicar às pastas existentes", a client folder that already has "Fiscal", or a trashed "Fiscal") → no duplicates, no "(2)" suffixes, trashed one left in trash and a live one created. Test in Task 2.
5. **Nullable creator columns breaking existing member screens** (document list, version history, folder tree, document-created notification listener) when the creator is a portal account → they render "<cliente> (portal)" / skip member-only logic, no 500. Test in Task 6.

---

### Task 1: Folder templates — schema, normalization and settings APIs

**Files:**
- Create: `apps/api/db/migrations/20261212100000-folder-templates.js`
- Create: `apps/api/src/modules/organizations/modules/customers/services/folder-template.ts` (+ `.spec.ts`)
- Modify: `apps/api/src/database/models/customer-settings.model.ts`, `apps/api/src/database/models/service-flow.model.ts`
- Modify: `.../customers/dto/update-customer-settings.dto.ts`, `.../useCases/settings/get-customer-settings.useCase.ts`, `.../useCases/settings/update-customer-settings.useCase.ts` (+ specs)
- Modify: `.../customers/dto/service-flows/create-service-flow.dto.ts`, `update-service-flow.dto.ts`, `.../useCases/service-flows/create-service-flow.useCase.ts`, `update-service-flow.useCase.ts`, and the get-service-flow use case response (+ specs)

**Interfaces:**
- Produces: columns `customer_settings.client_folder_template` and `service_flows.folder_template` (JSONB, NOT NULL, default `'[]'`); model attrs `clientFolderTemplate: string[]`, `folderTemplate: string[]`.
- Produces: `normalizeFolderTemplate(names: unknown): string[]` — throws `BadRequestException` with a pt-BR message on invalid input; returns trimmed names in the given order.
- Produces: settings GET adds `clientFolderTemplate: string[]`; PUT accepts optional `clientFolderTemplate?: string[]`. Service flow create/update accept `folderTemplate?: string[]`; get returns `folderTemplate: string[]`.

- [x] **Step 1: Write failing tests for `normalizeFolderTemplate`**

```ts
expect(normalizeFolderTemplate(['  Fiscal ', 'Contábil'])).toEqual(['Fiscal', 'Contábil']);
expect(() => normalizeFolderTemplate(['Fiscal', 'fiscal'])).toThrow('Pastas repetidas: Fiscal');
expect(() => normalizeFolderTemplate([''])).toThrow('O nome da pasta não pode ficar vazio');
expect(() => normalizeFolderTemplate(['a/b'])).toThrow('O nome da pasta não pode ter "/"');
expect(() => normalizeFolderTemplate(['x'.repeat(121)])).toThrow('O nome da pasta pode ter até 120 caracteres');
expect(() => normalizeFolderTemplate(Array.from({ length: 21 }, (_, i) => `P${i}`))).toThrow('Use até 20 pastas padrão');
expect(normalizeFolderTemplate([])).toEqual([]);
```

- [x] **Step 2: Run, see them fail** — `cd apps/api && pnpm test src/modules/organizations/modules/customers/services/folder-template.spec.ts` → FAIL (module not found).
- [x] **Step 3: Implement `normalizeFolderTemplate`** in `services/folder-template.ts`; export `FOLDER_TEMPLATE_MAX = 20`, `FOLDER_TEMPLATE_NAME_MAX = 120`.
- [x] **Step 4: Migration + models.** Add both JSONB columns (`allowNull: false`, `defaultValue: Sequelize.literal("'[]'::jsonb")`); `down` removes them. Model columns `@Column({ type: DataType.JSONB, field: '…', allowNull: false, defaultValue: [] })`.
- [x] **Step 5: Failing use-case tests** — update-customer-settings: `clientFolderTemplate: [' Fiscal ']` persists `['Fiscal']` and GET returns it; omitted field leaves the stored list unchanged; invalid list → 400 and nothing saved. Service flow: create with `folderTemplate: ['Contrato social']` stores it; update with `folderTemplate: []` clears it; get returns it.
- [x] **Step 6: Implement** — DTOs: `@IsOptional() @IsArray() @IsString({ each: true }) clientFolderTemplate?: string[]` (same for `folderTemplate`); use cases call `normalizeFolderTemplate` before saving; audit metadata includes before/after of the list.
- [x] **Step 7: Run** the touched specs and `src/database/schema-drift.spec.ts` → PASS.
- [x] **Step 8: Commit** `feat(customers): folder templates for client and serviço folders`.

### Task 2: Apply templates when folders are created, and on demand

**Files:**
- Create: `.../customers/useCases/folders/apply-folder-template.useCase.ts` (+ `.spec.ts`)
- Modify: `.../useCases/folders/ensure-customer-folder.useCase.ts`, `ensure-service-flow-folder.useCase.ts` (+ specs)
- Modify: `.../events/customer-folders-backfill-requested.publisher.ts`, `customer-folders-backfill.listener.ts` (+ spec)
- Create: `.../controllers/...` route `POST organizations/:orgId/customer-settings/apply-folder-templates` (in `customer-settings.controller.ts`) + `useCases/settings/request-apply-folder-templates.useCase.ts` (+ spec)
- Modify: `customers.module.ts`

**Interfaces:**
- Consumes: Task 1 columns.
- Produces: `ApplyFolderTemplateUseCase.execute({ organizationId: string; parentFolderId: string; names: string[]; userId: string }, transaction: Transaction): Promise<string[]>` → ids of folders it created. Uses `CreateFolderUseCase` directly (not `UniqueFolderCreatorService`): a name is skipped when a **live** child of `parentFolderId` has it (case-insensitive, trimmed); trashed children are ignored.
- Produces: backfill event payload gains `applyTemplates?: boolean` (default false). With it, the listener applies the client template to every client folder and each serviço's `serviceFlow.folderTemplate` to its folder, after ensuring them.
- Produces: `POST .../customer-settings/apply-folder-templates` → 202, `settings.edit`; 400 "Ative as pastas de clientes primeiro" when client folders are off.

- [x] **Step 1: Failing tests for `ApplyFolderTemplateUseCase`**: creates `Fiscal` and `Contábil` under the parent in order; a live `fiscal` child → only `Contábil` created; a trashed `Fiscal` child → a live `Fiscal` created and the trashed one untouched; running twice creates nothing the second time; returns created ids.
- [x] **Step 2: Run, see them fail.**
- [x] **Step 3: Implement** it; register in `customers.module.ts`.
- [x] **Step 4: Failing tests in the ensure use cases**: creating a new client folder creates the template folders inside it; an **existing** client folder does not get templates applied (so a deleted template folder stays deleted); same for serviço folders with `serviceFlow.folderTemplate`; with client folders off nothing is created.
- [x] **Step 5: Implement** — call `ApplyFolderTemplateUseCase` in the same transaction right after each folder is created (only in the "created now" branch).
- [x] **Step 6: Failing tests for the backfill + endpoint**: `applyTemplates: true` adds missing template folders to existing client and serviço folders and is idempotent; `applyTemplates` absent behaves exactly as before; endpoint publishes `{ organizationId, requestedByUserId, applyTemplates: true }`, 400 when client folders are off, 403 without `settings.edit`.
- [x] **Step 7: Implement**; add the new route to the org-guard route sweep expectations if the sweep lists routes explicitly.
- [x] **Step 8: Run** touched specs + `src/modules/organizations/guards/organization-permissions.guard.spec.ts` → PASS.
- [x] **Step 9: Commit** `feat(customers): apply folder templates on creation and on demand`.

### Task 3: Web — edit folder templates

**Files:**
- Create: `apps/web/src/components/customers/FolderTemplateEditor.tsx`
- Modify: `apps/web/src/components/settings/catalogs/CustomerFoldersCard.tsx`, `apps/web/src/hooks/api/customers/use-customer-settings.query.tsx`, `use-update-customer-settings.mutation.tsx`
- Create: `apps/web/src/hooks/api/customers/use-apply-folder-templates.mutation.tsx`
- Modify: `apps/web/src/app/dashboard/[orgId]/customers/service-flows/[serviceFlowId]/page.tsx`, `apps/web/src/hooks/api/service-flows/use-service-flow.query.tsx`, `use-create-service-flow.mutation.tsx`, `use-update-service-flow.mutation.tsx`

**Interfaces:**
- Consumes: Task 1 API fields, Task 2 endpoint.
- Produces: `<FolderTemplateEditor value={string[]} onChange={(v: string[]) => void} disabled?: boolean />` — list of names with add (input + "Adicionar pasta"), remove (icon button, `aria-label="Remover pasta <nome>"`), move up/down (icon buttons); client-side validation mirroring Task 1 messages.

- [x] **Step 1: Build `FolderTemplateEditor`** (Doc Era inputs/buttons, Lucide `folder` icon per row, helper text "Criadas dentro de cada pasta nova. Nunca renomeamos nem apagamos pastas.").
- [x] **Step 2: Clientes settings** — in `CustomerFoldersCard`, below the parent-folder picker and only when client folders are on: section "Pastas padrão do cliente" with the editor, saved with the existing settings save; button "Aplicar às pastas existentes" (secondary) that calls the new mutation and toasts "Criando as pastas que faltam. Isso pode levar alguns minutos.".
- [x] **Step 3: Serviço template page** — field "Pastas padrão do serviço" with the editor, sent as `folderTemplate` on create/update; helper text "Criadas dentro da pasta do serviço quando ele começa para um cliente.".
- [x] **Step 4: Verify** — `pnpm --filter web exec tsc --noEmit`, `pnpm --filter web lint`; on the local stack: save a client template, create a client → its folder has the template folders; "Aplicar às pastas existentes" fills an older client; start a serviço with a template → its folder has the subfolders.
- [x] **Step 5: Commit** `feat(web): edit client and serviço folder templates`.

### Task 4: Portal API — browse shared documents by folder

**Files:**
- Create: `apps/api/src/modules/portal/documents/portal-folder-index.ts` (+ `.spec.ts`)
- Modify: `apps/api/src/modules/portal/documents/list-portal-documents.useCase.ts`, `get-portal-document.useCase.ts`, `portal-documents.controller.ts`, its query DTO (+ specs)

**Interfaces:**
- Produces: `buildPortalFolderIndex(organizationId: string, customerId: string): Promise<PortalFolderIndex>` where
  ```ts
  type PortalFolderIndex = {
    rootFolderId: string | null;                       // the client's live folder, or null
    folders: Map<string, { id: string; name: string; parentId: string | null; sharedCount: number }>; // only folders under root with ≥1 shared doc in their subtree; parentId null = directly under root
    folderOfDocument: Map<string, string | null>;      // documentId → visible folder id (null = root)
  };
  ```
  Built with one recursive CTE over live `document_folders` starting at `customers.folder_id` (scoped by `organization_id`), plus the phase-1 `portalSharedDocumentsQuery` with `document.folderId` added to its attributes. Documents whose folder is outside the subtree map to `null` (root).
- Produces: `GET /portal/documents?folderId=<uuid>` (omit = root). Response:
  ```ts
  { items: PortalDocumentItem[]; total: number;
    folders: Array<{ id: string; name: string; documentCount: number }>; // children of the current folder, name ASC (pt-BR collation)
    breadcrumb: Array<{ id: string; name: string }> }                   // root excluded; [] at root
  ```
  With `search`, `folderId` is ignored, `folders` and `breadcrumb` are `[]`, and items come from all shared documents (phase-1 behavior). A `folderId` not in the index → 404 "Pasta não encontrada".
- Produces: `GET /portal/documents/:documentId` adds `breadcrumb: Array<{ id: string; name: string }>` (the document's visible folder path).

- [x] **Step 1: Failing tests for `buildPortalFolderIndex`**: client folder `C` with `C/Fiscal/2026/doc1` shared and `C/Interno/doc2` not shared → index has `Fiscal` (parentId null, sharedCount 1) and `2026` (parentId Fiscal), no `Interno`; a shared doc in a folder outside `C` → root; trashed subfolder excluded; another client's folder never included even if a doc there is shared with this client by link (→ root); no client folder → `rootFolderId` null, all docs at root.
- [x] **Step 2: Run, see them fail. Step 3: Implement.**
- [x] **Step 4: Failing controller/use-case tests**: root lists root docs + `Fiscal`; `?folderId=<Fiscal>` lists `2026` and breadcrumb `[Fiscal]`; `?folderId=<Interno>` → 404; `?folderId=<sibling client's folder>` → 404; search ignores folders; detail returns breadcrumb `[Fiscal, 2026]`.
- [x] **Step 5: Implement**; pagination and ordering of `items` unchanged.
- [x] **Step 6: Run** portal specs → PASS. **Step 7: Commit** `feat(portal): browse shared documents by folder`.

### Task 5: Portal UI — folders in Documentos

**Files:**
- Modify: `apps/portal/src/hooks/use-portal-documents.ts`, `apps/portal/src/app/(app)/documentos/page.tsx`, `apps/portal/src/app/(app)/documentos/[id]/page.tsx`

**Interfaces:**
- Consumes: Task 4 response shapes. URL state: `/documentos?pasta=<folderId>`.

- [x] **Step 1:** Hook gains `folderId?: string` param and the new response fields.
- [x] **Step 2:** Documentos page: breadcrumb ("Documentos" › folder names, each a link) above the table when inside a folder; folder rows first in the table (Lucide `folder` icon, name, "<n> documentos" in the type line, no size/date), linking to `?pasta=`; page title is the current folder's name inside a folder; search box hides folder rows and breadcrumb while searching; a 404 for `pasta` shows the empty state "Pasta não encontrada" with a link back to Documentos.
- [x] **Step 2b:** Viewer breadcrumb shows the document's folder path.
- [x] **Step 3: Verify** `pnpm --filter portal exec tsc --noEmit`, `pnpm --filter portal lint`; headless check at 1280 and 390 px on the local stack (folders listed, navigation, breadcrumb, search flattening).
- [x] **Step 4: Commit** `feat(portal): folder navigation in Documentos`.

### Task 6: Schema for client uploads and requests

**Files:**
- Create: `apps/api/db/migrations/20261212100100-portal-requests-and-client-uploads.js`
- Create: `apps/api/src/database/models/customer-document-request.model.ts`
- Modify: `document.model.ts`, `document-version.model.ts`, `document-folder.model.ts`, `audit-log.model.ts`, `src/database/enums/notification-type.enum.ts`, the models index used by `createTestModuleBuilder`
- Modify: every consumer of `createdByUserId` / `uploadedByUserId` that assumes a user (find with `grep -rn "createdByUserId\|uploadedByUserId\|createdByUser\b\|uploadedByUser\b" apps/api/src`), at least: `notifications/events/documentCreated.listener.ts`, document list/detail/version-history use cases, folder tree use case; and the web types/renderers that show the creator (`grep -rn "createdBy\|uploadedBy" apps/web/src`)
- Create: `apps/api/tests/factories/customerDocumentRequest.factory.ts`

**Interfaces:**
- Produces columns: `documents.created_by_customer_account_id`, `document_versions.uploaded_by_customer_account_id`, `document_folders.created_by_customer_account_id` (UUID, nullable, FK `customer_accounts` `SET NULL`), the user columns made nullable, and check constraints `documents_creator_one_chk`, `document_versions_uploader_one_chk`, `document_folders_creator_one_chk`: `(user_col IS NULL) <> (account_col IS NULL)`. `audit_logs.customer_account_id` (nullable FK).
- Produces table `customer_document_requests` exactly as the spec lists (status VARCHAR(20) with CHECK in the four values, default `'pending'`; `due_date` DATE; FKs to organizations/customers/document_folders/customer_service_flows/customer_service_flow_steps/service_flow_step_documents/organization_members; indexes `(organization_id, customer_id, status)` and `(customer_id, created_at DESC)`), plus join table `customer_document_request_files` (`id`, `request_id`, `document_id`, `version_id`, `created_at`) recording which documents each submission created.
- Produces: `NotificationType.DOCUMENT_REQUEST_SUBMITTED = 'document_request_submitted'` (+ `ALTER TYPE notification_type_enum ADD VALUE IF NOT EXISTS` outside the transaction).
- Produces: model `CustomerDocumentRequest` with `CustomerDocumentRequestStatus` enum (`PENDING='pending'`, `SUBMITTED='submitted'`, `ACCEPTED='accepted'`, `CANCELLED='cancelled'`) and `CustomerDocumentRequestFile` model.

- [x] **Step 1:** Migration + models; schema-drift spec PASS.
- [x] **Step 2: Failing tests** for the Review Focus #5 consumers: a document created by a portal account appears in the org document list/detail/version history with creator `{ type: 'customer', name: '<customer name> (portal)' }` (or the shape those endpoints already use, extended — pick one and use it everywhere); the document-created notification listener does nothing (no throw) when `createdByUserId` is null; the check constraint rejects a document with both or neither creator.
- [x] **Step 3: Implement** the consumer changes (API) and the matching web renderers.
- [x] **Step 4: Run** touched specs + schema drift; `pnpm --filter web exec tsc --noEmit`. **Step 5: Commit** `feat(api): schema for portal requests and client-attributed uploads`.

### Task 7: Org side — document requests API and emails

**Files:**
- Create: `.../customers/controllers/portal/customer-document-requests.controller.ts`
- Create: `.../customers/useCases/portal/requests/{create,list,cancel,accept,reject}-document-request.useCase.ts` (+ specs), `.../dto/portal/{create,reject}-document-request.dto.ts`
- Create: `apps/api/src/modules/email/emails/portalDocumentRequested.useCase.ts`, `portalDocumentRequestRejected.useCase.ts` + templates `src/modules/email/templates/portal-document-requested/`, `portal-document-request-rejected/`
- Modify: `customers.module.ts`, `email.module.ts`

**Interfaces:**
- Routes (all `customers.portal_share`, base `organizations/:orgId/customers/:customerId/document-requests`): `POST /` create; `GET /` list (`?status=`); `POST /:requestId/cancel`; `POST /:requestId/accept`; `POST /:requestId/reject` body `{ reason: string }` (1–500 chars).
- Create body: `{ title: string (1–200); description?: string (≤ 2000); dueDate?: 'YYYY-MM-DD' (today or later); targetFolderId?: uuid; customerServiceFlowStepId?: uuid; serviceFlowStepDocumentId?: uuid }`. Rules: portal must be enabled (`assertPortalEnabled`) and the client must have an **active** portal account (400 "O cliente ainda não tem acesso ao portal"); `targetFolderId` must be the client's folder or a live descendant (else 400 "Escolha uma pasta do cliente"); with step ids, both must belong to this client's serviço and that step, title defaults to the expected document's name and target defaults to the serviço folder; without a target, the client folder root.
- List item: `{ id, title, description, dueDate, status, rejectionReason, targetFolder: {id,name}|null, serviceFlow: {id,name}|null, createdAt, submittedAt, reviewedAt, files: Array<{ documentId, name, versionId, visibleInPortal }> }`, newest first.
- Accept: only `submitted` → `accepted`. Reject: only `submitted` → `pending` with reason; each submitted file's `customer_documents.visible_in_portal = false`; email the client. Cancel: only `pending` → `cancelled`. Wrong state → 409 "Esta solicitação não está mais aguardando essa ação". Every action audited (`AuditResourceType.CUSTOMER`, details include request id).
- Emails (sent after commit, failures logged like the invite): requested → subject "<org>: novo documento solicitado", link `buildPortalUrl(slug, '/solicitacoes')`; rejected → subject "<org>: envie o documento novamente", with the reason.

- [x] **Step 1: Failing tests** per use case covering the rules above, including: another org's / another client's request id → 404; target folder of another client → 400; step ids from another client's serviço → 400; state machine 409s; reject hides the files; emails sent with the right link (MockEmailModule).
- [x] **Step 2: Run, fail. Step 3: Implement. Step 4: Run** + org-guard route sweep → PASS.
- [x] **Step 5: Commit** `feat(customers): document requests (org side)`.

### Task 8: Portal API — requests, presigned uploads and submit

**Files:**
- Create: `apps/api/src/modules/portal/requests/{portal-requests.controller.ts, list-portal-requests.useCase.ts, create-portal-upload-url.useCase.ts, submit-portal-request.useCase.ts, upload-content-check.ts}` (+ specs), DTOs
- Create: `apps/api/src/modules/organizations/modules/organization-members/…/list-member-ids-with-permission.ts` (or next to the guard helper `getMemberPermissionNames`) + spec
- Modify: `CreateFolderUseCase`, `UniqueFolderCreatorService`, `EnsureCustomerFolderUseCase`, `ApplyFolderTemplateUseCase` and their callers (FolderCreator, below); `CreateDocumentUseCase` (creator alternative)
- Modify: `apps/api/src/modules/portal/portal.module.ts`, `apps/api/src/modules/storage/storage.module.ts` (export what the submit needs), `UploadFileUseCase` (extract `checkStorageLimit` into an exported `StorageQuotaService.assertCanStore(organizationId, bytes, transaction?)` reused by both)

**Interfaces:**
- Routes (portal session): `GET /portal/requests` → `{ items: Array<{ id, title, description, dueDate, status: 'pending'|'submitted'|'accepted', rejectionReason, createdAt, submittedAt, files: Array<{ documentId, name }> }> }` (cancelled excluded; pending first by due date, then the rest newest first); `POST /portal/requests/:requestId/upload-url` body `{ filename: string; mimeType: string; size: number }` → `{ key: string; url: string; headers: { 'Content-Type': string }; expiresIn: 900 }`; `POST /portal/requests/:requestId/submit` body `{ files: Array<{ key: string; filename: string }> }` (1–20) → `{ status: 'submitted' }`.
- Key format (server-generated): `portal-uploads/<organizationId>/<requestId>/<uuid v4><ext>`; `ext` from the allowed-type table. Presigned `PutObjectCommand` via `'S3_PRESIGN_CLIENT'` with `ContentType` and `ContentLength` signed.
- `upload-content-check.ts`: `ALLOWED_UPLOAD_TYPES` (mime → { ext, magic: 'pdf'|'png'|'jpeg'|'zip'|'ole'|'text' }), `PORTAL_UPLOAD_MAX_BYTES = 52_428_800`, `PORTAL_UPLOAD_MAX_FILES = 20`, `detectContent(bytes: Buffer): 'pdf'|'png'|'jpeg'|'zip'|'ole'|'text'|null` (`%PDF-`; `89 50 4E 47 0D 0A 1A 0A`; `FF D8 FF`; `50 4B 03 04`; `D0 CF 11 E0 A1 B1 1A E1`; text = first 4 KB has no NUL byte and decodes as UTF-8).
- Submit, per file in one transaction: key must match the format for **this** org and request (else 400 "Arquivo inválido", nothing created); `HeadObject` size ≤ max and equal to what was signed; `GetObject` range `bytes=0-4095` and `detectContent` matches the mime's magic (else delete the object, 400 "<filename>: o conteúdo não corresponde ao tipo do arquivo"); quota via `StorageQuotaService`; `storage_files` row (`folder: 'portal-uploads'`, `uploaded_by: null`, `organization_id`); ensure the client folder (`EnsureCustomerFolderUseCase` with `{ customerAccountId }` as creator) and resolve the target (request target if live, else client folder root); `CreateDocumentUseCase` with `createdByCustomerAccountId` (extend its params; exactly one creator); `customer_documents` link with `visible_in_portal = true`, `portal_version_id` = the new version, `shared_at = now`; if the request is tied to a step, create `customer_service_flow_step_documents` as the firm-side upload does; `customer_document_request_files` rows; request → `submitted`, `submitted_at = now`, `rejection_reason = null`; audit with `customerAccountId`; after commit, in-app notification `DOCUMENT_REQUEST_SUBMITTED` to every active member holding `customers.portal_share` (dedup key `request-submitted:<requestId>:<submittedAt>`). Only `pending` requests accept upload-url/submit (else 409).
- Produces: `type FolderCreator = { userId: string } | { customerAccountId: string }` (in `.../customers/services/folder-creator.ts`), accepted by `CreateFolderUseCase`, `UniqueFolderCreatorService.create`, `EnsureCustomerFolderUseCase` and `ApplyFolderTemplateUseCase` in place of the bare user id (existing callers pass `{ userId }`), so folders the portal upload creates are attributed to the portal account.
- Produces: `listMemberIdsWithPermission(organizationId: string, permission: string, transaction?): Promise<string[]>` (active members whose active permission sets include it).

- [x] **Step 1: Failing tests for `detectContent`** with real byte prefixes for each kind and a renamed binary (`MZ` header) → null.
- [x] **Step 2: Failing tests for the use cases** (MinIO is available in tests via the mocked/real S3 client used by storage specs — follow `uploadFile.useCase.spec.ts`): upload-url for another client's request → 404; disallowed mime → 400 "Tipo de arquivo não aceito"; size over 50 MB → 400 "O arquivo tem <x> MB e o limite é 50 MB"; submit with a key of another request/org → 400 and no rows; PNG bytes declared as PDF → 400, object deleted; happy path creates document in the target folder attributed to the portal account, visible and pinned, request submitted, notification to members with the permission only; trashed target → client folder root; non-pending request → 409; storage quota exceeded → 400 and no rows.
- [x] **Step 3: Run, fail. Step 4: Implement. Step 5: Run** + portal route sweep (add the three routes) → PASS.
- [x] **Step 6: Commit** `feat(portal): document requests with direct-to-S3 uploads`.

### Task 9: Web (firm) — requests on the client page

**Files:**
- Create: `apps/web/src/components/customers/CustomerDetailsPanel/CustomerDocumentRequestsSection.tsx`, `apps/web/src/components/customers/CreateDocumentRequestDialog.tsx`, `RejectDocumentRequestDialog.tsx`
- Create: `apps/web/src/hooks/api/customers/use-customer-document-requests.query.tsx` and mutations (create, cancel, accept, reject)
- Modify: `CustomerDetailsPanel/index.tsx` (mount after the documents section when `portalEnabled`), `apps/web/src/components/customers/CustomerServiceFlowTimeline.tsx` ("Solicitar ao cliente" on a missing expected document, opening the create dialog prefilled)
- Modify: notification rendering for `document_request_submitted` (link to the client page)

**Interfaces:**
- Consumes: Task 7 routes. `FolderPicker` restricted to the client's folder subtree for the target.

- [x] **Step 1:** Section "Solicitações de documentos": table (title, prazo, status badge — Aguardando envio / Enviado / Aceito / Cancelado; rejected-and-pending shows "Recusado: <motivo>" under the title), actions by status (submitted: Ver arquivos, Aceitar, Recusar; pending: Cancelar). Hidden without `customers.portal_share`; disabled state with reason when the client has no active portal access.
- [x] **Step 2:** Create dialog (Título, Descrição, Prazo, Pasta de destino) and reject dialog (Motivo, required).
- [x] **Step 3:** "Solicitar ao cliente" from the serviço timeline.
- [ ] **Step 4: Verify** tsc + lint (done); portal upload to a pending request verified with Task 10; NOT done: firm-side accept/reject round trip in the web UI.
- [x] **Step 5: Commit** `feat(web): request documents from clients`.

### Task 10: Portal UI — Solicitações

**Files:**
- Create: `apps/portal/src/app/(app)/solicitacoes/page.tsx`, `apps/portal/src/hooks/use-portal-requests.ts`, `apps/portal/src/components/request-upload.tsx`
- Modify: `apps/portal/src/components/portal-header.tsx` (nav item "Solicitações" with pending count badge), `apps/portal/src/lib/format.ts` (shared upload limits for client-side checks)

**Interfaces:**
- Consumes: Task 8 routes. Upload: `PUT` the file to `url` with `headers` using `fetch`/axios **without** the portal API instance (no cookies, no CSRF header), progress via `XMLHttpRequest`/axios `onUploadProgress`; then submit the keys through the portal API.

- [x] **Step 1:** Page per the canvas: "Aguardando envio" cards (title, description, prazo badge, rejection reason in a danger alert when present, dropzone "Arraste os arquivos aqui ou escolha no computador", list of selected files with progress and remove, primary "Enviar para o escritório" enabled when all uploads finished); "Enviadas" table (title, enviado em, situação: Em análise / Aceito). Client-side checks mirror the server (type, 50 MB, 20 files) with the same messages. On phones, the file input also offers the camera (`accept` includes `image/*`).
- [x] **Step 2:** Header nav gains "Solicitações" + count of pending; empty state "Nenhuma solicitação no momento.".
- [x] **Step 3: Verify** tsc + lint; headless at 1280/390 on the local stack: upload a PDF and a PNG, submit, see it in the firm UI; a renamed `.exe` is refused with the server message. Confirm MinIO accepts the browser PUT from the portal origin (CORS); if not, add the bucket CORS rule to `docker-compose.yml`'s `minio-setup` service.
- [x] **Step 4: Commit** `feat(portal): Solicitações with direct uploads`.

### Task 11: Infra, docs and wrap-up

**Files:**
- Modify: `documentation/portal/README.md` (S3 CORS now needs `PUT` + `Content-Type` header from `https://*.<portal-domain>`; `portal-uploads/` prefix; lifecycle rule deleting `portal-uploads/` objects older than 1 day that never became `storage_files` is a follow-up, note it), `terraform/` S3 CORS placeholder, this plan's Status block, `CLAUDE.md` portal line if behavior changed.

- [x] **Step 1:** Docs + terraform placeholder.
- [x] **Step 2:** Full API suite (command in Global Constraints) green; web + portal tsc/lint green.
- [x] **Step 3: Commit** `docs(portal): phase 2 deploy notes`; then final whole-branch review per the execution skill.
