# Client and Service Folders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Opt-in per org: every client gets a folder under a chosen parent folder, every service a subfolder inside it; uploads from a client/service land there and are linked to the client.

**Architecture:** A `customer_settings` table owned by the customers module holds the option. Idempotent "ensure folder" use cases create client/service folders inside the create-customer / create-service transactions, and a RabbitMQ listener (via the outbox) backfills existing clients when the option is turned on. A new upload endpoint creates the document and its client link in one transaction. `DeleteFolderUseCase` refuses to trash the configured parent or its ancestors while the option is on.

**Tech Stack:** NestJS 11, sequelize-typescript, PostgreSQL, RabbitMQ (`@DoceraSubscribe`, outbox), Next.js App Router, React Query, Shadcn.

**Spec:** `docs/superpowers/specs/2026-12-09-client-folders-design.md`

## Global Constraints

- All user-facing text in pt-BR.
- Every route under `organizations/:orgId/...`: `@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)` + `@RequireOrgPermission(...)`; every query scoped by `organizationId`; never trust a folder/customer id from the body without an org-scoped lookup.
- Schema changes only through a new migration in `apps/api/db/migrations/`; `src/database/schema-drift.spec.ts` must pass.
- Tests: `createTestModuleBuilder({ providers: [...] })`, never `AppModule`; close the module in `afterAll`. Run only touched specs: `cd apps/api && pnpm test <path>`. Node 22.
- The system never moves existing folders or documents. Moving a document in/out of a client folder never links/unlinks it; linking never moves.
- Permissions: read settings `customers.read`; update settings and rebuild `settings.edit`; upload for a client `customers.link_documents`.
- Folder names ≤ 255 chars; uniqueness is only among **live** siblings (`document_folders_org_parent_name_live_unique`).

## Review Focus

1. **Two clients with the same name** (no CPF/CNPJ) → second folder is `"<name> (2)"`; a *trashed* sibling with the same name does not force a suffix. Pinned in Task 3.
2. **Very long client names** (255 chars) plus a suffix → name truncated so the full name with suffix is ≤ 255. Pinned in Task 3.
3. **Backfill message delivered after the option was turned off** (or the org's parent was cleared) → listener does nothing. Pinned in Task 5.
4. **Parent folder set to a trashed folder or another org's folder** → 404 `'Pasta não encontrada'`, setting unchanged. Pinned in Task 2.
5. **Trashing a client folder (child of the parent)** is still allowed while trashing the parent or any ancestor is 409. Pinned in Task 6.

---

### Task 1: Schema — `customer_settings`, `customers.folder_id`, `customer_service_flows.folder_id`

**Files:**
- Create: `apps/api/db/migrations/20261210100000-client-folders.js`
- Create: `apps/api/src/database/models/customer-settings.model.ts`
- Modify: `apps/api/src/database/models/customer.model.ts`, `customer-service-flow.model.ts`, `apps/api/src/database/database-models.ts`
- Test: `apps/api/src/database/schema-drift.spec.ts` (existing)

**Interfaces:**
- Produces: model `CustomerSettings` (`tableName: 'customer_settings'`, underscored, timestamps) with `organizationId: string` (PK, FK organizations, ON DELETE CASCADE), `clientFoldersEnabled: boolean` (default false), `clientFoldersParentFolderId: string | null` (FK document_folders, ON DELETE SET NULL), `BelongsTo` `parentFolder`. `Customer.folderId: string | null`, `CustomerServiceFlow.folderId: string | null` (FK document_folders ON DELETE SET NULL, indexes `customers_folder_id_idx`, `customer_service_flows_folder_id_idx`), each with `BelongsTo(() => DocumentFolder, 'folderId') folder`.

- [ ] **Step 1:** Write the migration (one transaction, `down` reverses), following `20261209160000-soft-purge-signed-documents.js`.
- [ ] **Step 2:** Add the model and columns, register `CustomerSettings` in `database-models.ts`.
- [ ] **Step 3:** Run `cd apps/api && pnpm test src/database/schema-drift.spec.ts` → PASS.
- [ ] **Step 4:** `pnpm --filter api exec tsc --noEmit` → no errors.
- [ ] **Step 5:** Commit `feat(api): customer_settings table and folder_id on customers and services`.

### Task 2: Settings API (get / update / rebuild)

**Files:**
- Create: `apps/api/src/modules/organizations/modules/customers/useCases/settings/get-customer-settings.useCase.ts`, `update-customer-settings.useCase.ts`, `request-customer-folders-backfill.useCase.ts` (+ `.spec.ts` for update and request)
- Create: `.../customers/events/customer-folders-backfill-requested.publisher.ts`
- Create: `.../customers/controllers/customer-settings.controller.ts`
- Create: `.../customers/dto/update-customer-settings.dto.ts`
- Modify: `.../customers/customers.module.ts` (SequelizeModule.forFeature `CustomerSettings`, providers, controller)

**Interfaces:**
- Produces:
  - `GetCustomerSettingsUseCase.execute({ organizationId }, tx?) → CustomerSettingsResponse` where `CustomerSettingsResponse = { clientFoldersEnabled: boolean; clientFoldersParentFolder: { id: string; name: string } | null }` (no row → `{ false, null }`).
  - `UpdateCustomerSettingsUseCase.execute({ organizationId, userId, clientFoldersEnabled: boolean, clientFoldersParentFolderId: string | null }, tx?) → CustomerSettingsResponse`. Upserts the row. When enabling, parent id is required (`BadRequestException('Selecione a pasta onde as pastas de clientes serão criadas')`) and must be a live folder of the org (`NotFoundException('Pasta não encontrada')`). Publishes the backfill only on a false→true transition. Audit log via `AuditService` (`AuditAction.UPDATE`, `AuditResourceType.CUSTOMER`, `resourceId: organizationId`, `metadata.details: { clientFoldersEnabled, clientFoldersParentFolderId }`).
  - `CustomerFoldersBackfillRequestedPublisher.execute({ organizationId, requestedByUserId }, tx)` → `CUSTOMER_EXCHANGE`, routing key `'customer.folders.backfill_requested'`.
  - `RequestCustomerFoldersBackfillUseCase.execute({ organizationId, userId })` → publishes; `BadRequestException('A criação de pastas de clientes está desativada')` when off.
  - Routes (controller path `organizations/:orgId/customer-settings` — not under `customers/` so it can't collide with `customers/:customerId`): `GET /` (`customers.read`), `PUT /` (`settings.edit`), `POST /rebuild-folders` (`settings.edit`, 202).

- [ ] **Step 1: Failing tests** in `update-customer-settings.useCase.spec.ts`:
  - `enables with a live parent and publishes customer.folders.backfill_requested once` (second identical PUT publishes nothing).
  - `rejects enabling without a parent` → `BadRequestException`.
  - `rejects a parent from another organization` and `rejects a trashed parent` → `NotFoundException`, row unchanged.
  - `changing the parent while enabled does not publish a backfill`.
  - `disabling keeps the parent id and publishes nothing`.
  - In `request-customer-folders-backfill.useCase.spec.ts`: publishes when on; `BadRequestException` when off/no row.
- [ ] **Step 2:** Run both specs → FAIL (modules not found).
- [ ] **Step 3:** Implement the use cases, publisher, DTO (`class-validator`, pt-BR messages), controller; register in the module.
- [ ] **Step 4:** Run both specs → PASS. (`consumer-wiring.spec.ts` checks consumers, not publishers; it's run in Task 5 when the consumer exists.)
- [ ] **Step 5:** Commit `feat(api): customer folder settings endpoints`.

### Task 3: Folder naming and ensure-folder use cases

**Files:**
- Create: `.../customers/services/customer-folder-name.ts`
- Create: `.../customers/useCases/folders/ensure-customer-folder.useCase.ts`, `ensure-service-flow-folder.useCase.ts` (+ specs)
- Modify: `.../customers/customers.module.ts`

**Interfaces:**
- Consumes: `CustomerSettings` (Task 1), `CreateFolderUseCase.execute({ organizationId, name, parentFolderId, createdByUserId }, tx)` (exported by `DocumentsModule`).
- Produces:
  - `customerFolderBaseName(customer: { name: string; document: string | null }): string` → `"Maria Souza (123.456.789-00)"` or `"Maria Souza"`.
  - `withNameSuffix(base: string, n: number): string` → n=1 → base; n≥2 → `"<base> (n)"`, truncating `base` so the result is ≤ 255.
  - `EnsureCustomerFolderUseCase.execute({ organizationId, customerId, userId }, tx) → string | null` (folder id, or null when the option is off / no parent).
  - `EnsureServiceFlowFolderUseCase.execute({ organizationId, customerServiceFlowId, userId }, tx) → string | null` (ensures the client folder first; name = `customerServiceFlow.name`).
- Behavior: lock the customer / service-flow row (`lock: transaction.LOCK.UPDATE`). If `folderId` is set and the folder row exists **with `scope('withDeleted')`** (trashed counts as present) → return it. Otherwise pick the first `n` whose `withNameSuffix(base, n)` has no live sibling under the parent, create via `CreateFolderUseCase` inside a savepoint (`sequelize.transaction({ transaction: tx }, ...)`), and on `ConflictException` (concurrent clash) retry with the next `n` (max 5 attempts). Save `folderId`.

- [ ] **Step 1: Failing tests:**
  - name helper: `customerFolderBaseName` with/without document; `withNameSuffix('a'.repeat(255), 2)` has length 255 and ends with `' (2)'`.
  - ensure customer: `returns null when settings are off`; `creates the folder under the parent and stores folderId`; `is idempotent` (second call returns same id, one folder exists); `uses "<name> (2)" when a live sibling has the name`; `ignores a trashed sibling with the same name`; `keeps a trashed client folder instead of creating a new one`; `creates a new folder when folderId is null after a purge`.
  - ensure service flow: `creates the client folder then the service folder inside it`; `two services with the same name get "<name>" and "<name> (2)"`; `returns null when off`.
- [ ] **Step 2:** Run the specs → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the specs → PASS.
- [ ] **Step 5:** Commit `feat(api): ensure client and service folders`.

### Task 4: Create folders for new clients and services

**Files:**
- Modify: `.../customers/useCases/create-customer.useCase.ts`, `.../customer-service-flows/create-customer-service-flow.useCase.ts` (+ their specs)
- Modify: `get-customer.useCase.ts`, `get-customer-service-flow.useCase.ts` responses: add `folderId: string | null`.

**Interfaces:**
- Consumes: Task 3 use cases.

- [ ] **Step 1: Failing tests:** in `create-customer.useCase.spec.ts` — `creates the client folder when client folders are enabled` and `creates no folder when disabled`; in `create-customer-service-flow.useCase.spec.ts` — `creates the service folder inside the client folder when enabled` (client created before the option was on also gets its folder now). Add the ensure use cases (and `CreateFolderUseCase` + its deps) to those specs' providers.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Call `ensureCustomerFolder` / `ensureServiceFlowFolder` inside the existing transaction after the row is created; add `folderId` to the get responses.
- [ ] **Step 4:** Run the two create specs and the two get specs → PASS.
- [ ] **Step 5:** Commit `feat(api): create folders for new clients and services`.

### Task 5: Backfill listener

**Files:**
- Create: `.../customers/events/customer-folders-backfill.listener.ts` (+ spec)
- Modify: `.../customers/customers.module.ts`

**Interfaces:**
- Consumes: publisher from Task 2, ensure use cases from Task 3.
- Produces: `CustomerFoldersBackfillListener.execute({ organizationId, requestedByUserId })` decorated `@DoceraSubscribe({ exchange: CUSTOMER_EXCHANGE, routingKey: 'customer.folders.backfill_requested', queue: 'customer.folders.backfill_requested' })`.
- Behavior: re-read settings; if off or no parent → return. Page through the org's non-deleted customers by `id` (batch 200); for each, one transaction: ensure client folder, then ensure every non-deleted service flow's folder. Catch + `logger.error` per client and continue. Uses `requestedByUserId` as folder creator. Never touches documents.

- [ ] **Step 1: Failing tests:** `creates folders for existing clients and their services`; `skips clients that already have a folder`; `does nothing when the option was turned off before delivery`; `does not move or link existing documents` (a document already linked to the client stays in its folder); `one failing client does not stop the others` (spy `EnsureCustomerFolderUseCase` to throw for one id).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement and register.
- [ ] **Step 4:** Run the spec and `src/modules/events/consumer-wiring.spec.ts` → PASS.
- [ ] **Step 5:** Commit `feat(api): backfill client folders when the option is enabled`.

### Task 6: Protect the parent folder from being trashed

**Files:**
- Modify: `apps/api/src/modules/organizations/modules/documents/useCases/folders/delete-folder.useCase.ts` (+ spec)
- Modify: `.../documents/documents.module.ts` (forFeature `CustomerSettings`)

**Interfaces:**
- Behavior: before trashing, if the org's `customer_settings` is enabled with parent `P`, and the folder being trashed is `P` or an ancestor of `P` (walk `P`'s `parentFolderId` chain, org-scoped), throw `ConflictException('Esta pasta é usada como pasta de clientes. Desative a opção em Configurações > Cadastros para excluí-la.')`. Read `CustomerSettings` by model directly (no import of `CustomersModule` — avoids a cycle).

- [ ] **Step 1: Failing tests:** `rejects trashing the configured parent while enabled`; `rejects trashing an ancestor of the parent`; `allows trashing a client folder inside the parent`; `allows trashing the parent when the option is off`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `delete-folder.useCase.spec.ts` → PASS.
- [ ] **Step 5:** Commit `feat(api): keep the client folders parent from being trashed`.

### Task 7: Upload a document for a client (one transaction)

**Files:**
- Create: `.../customers/useCases/create-customer-document-link.useCase.ts`
- Modify: `.../customers/useCases/link-document-to-customer.useCase.ts` (use the new one after its access check)
- Create: `.../customers/useCases/upload-customer-document.useCase.ts` (+ spec), `.../controllers/upload-customer-document.controller.ts`, `.../dto/upload-customer-document.dto.ts`
- Modify: `.../customer-service-flows/create-customer-service-flow-step-document.useCase.ts` (+ spec)

**Interfaces:**
- Produces:
  - `CreateCustomerDocumentLinkUseCase.execute({ organizationId, customerId, documentId, userId, memberId }, tx) → CustomerDocument` — inserts the link if absent (returns the existing one otherwise), audit log, `customer.document.linked` event. No access check (callers do it). Extracted because `CheckDocumentAccessUseCase` doesn't take a transaction and can't see a document created in the same one.
  - `UploadCustomerDocumentUseCase.execute({ organizationId, customerId, userId, name, description?, storageFileId, customerServiceFlowId?, folderId? }, tx?) → { id: string; versionId: string; folderId: string }`. Target folder: the service flow's folder (flow must belong to this customer and org) if live; else the client's folder if live; else `folderId` from the body (org-scoped, live); else `BadRequestException('Selecione uma pasta')`. Then `CreateDocumentUseCase` + `CreateCustomerDocumentLinkUseCase` in the same transaction.
  - Route: `POST organizations/:orgId/customers/:customerId/documents/upload`, `customers.link_documents`.
  - `CreateCustomerServiceFlowStepDocumentUseCase` additionally calls `CreateCustomerDocumentLinkUseCase` so step documents appear in the client's list.

- [ ] **Step 1: Failing tests:** `uploads into the client folder and links it`; `uploads into the service folder when customerServiceFlowId is given`; `falls back to the given folderId when the client folder is trashed`; `rejects without any folder` → `BadRequestException`; `rejects a service flow from another customer` → `NotFoundException`; `rolls back the document when linking fails`; in the step-document spec: `also links the document to the client` (and doesn't fail if already linked); existing `link-document-to-customer.useCase.spec.ts` stays green.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the three specs → PASS.
- [ ] **Step 5:** Commit `feat(api): upload documents for a client into its folder`.

### Task 8: Web — settings card

**Files:**
- Create: `apps/web/src/hooks/api/customers/use-customer-settings.query.tsx`, `use-update-customer-settings.mutation.tsx`, `use-rebuild-customer-folders.mutation.tsx`
- Create: `apps/web/src/components/settings/catalogs/CustomerFoldersCard.tsx`
- Modify: `apps/web/src/app/dashboard/[orgId]/settings/catalogs/page.tsx` (render `<CustomerFoldersCard orgId={orgId} />` after `CustomerFieldsCard`)

**Interfaces:** Consumes Task 2 routes. Query key `["customer-settings", organizationId]`.

- [ ] **Step 1:** Build the card: title "Pastas de clientes"; switch "Criar uma pasta para cada cliente"; folder picker (reuse `components/customers/FolderPicker` + `useFolderTreeQuery`) labelled "Pasta onde as pastas de clientes serão criadas"; helper text when changing the parent while on: "Novos clientes serão criados na nova pasta. As pastas existentes não serão movidas."; button "Recriar pastas" (only when on). Hide edit controls without `settings.edit` (follow the existing permission-guard pattern in `documentation/frontend/components-and-structure.md`). Toasts in pt-BR.
- [ ] **Step 2:** `pnpm --filter web exec tsc --noEmit` and `pnpm --filter web lint` → clean.
- [ ] **Step 3:** Commit `feat(web): client folders setting`.

### Task 9: Web — upload from the client page and the service step

**Files:**
- Create: `apps/web/src/hooks/api/customers/use-upload-customer-document.mutation.tsx`, `apps/web/src/components/customers/UploadCustomerDocumentDialog.tsx`
- Modify: `components/customers/CustomerDetailsPanel/CustomerDocumentsSection.tsx`, `components/customers/UploadCustomerServiceFlowStepDocumentDialog.tsx`, customer/service-flow TS types (add `folderId`), `CustomerHeader.tsx` (folder link)

**Interfaces:** Consumes Task 7 route and `folderId` from Task 4 responses.

- [ ] **Step 1:** "Enviar documento" button next to "Vincular documento" opens `UploadCustomerDocumentDialog` (file, name, description; folder picker shown only when `customer.folderId` is null). Upload file (`useUploadFileMutation`), then the new mutation; invalidate `["customers", orgId, customerId, "documents"]`.
- [ ] **Step 2:** In the step dialog's "Enviar novo" tab: replace `useCreateDocumentMutation` with the new mutation passing `customerServiceFlowId`; hide the folder picker when the flow has a `folderId`; keep the step link call afterwards.
- [ ] **Step 3:** Client header shows "Abrir pasta" linking to the documents page at `customer.folderId` when set.
- [ ] **Step 4:** `pnpm --filter web exec tsc --noEmit`, `pnpm --filter web lint` → clean. Then run the app (`/run`) and check: enable the option, create a client → folder appears; upload from the client page lands in it and shows in the client list; start a service → subfolder; upload from a step lands in it.
- [ ] **Step 5:** Commit `feat(web): upload client documents into their folder`.
