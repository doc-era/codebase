# Pastas de clientes e atendimentos — design

Date: 2026-12-09 · Status: draft (builder check done), awaiting approval

## Intent

Give each client (`Customer`) its own folder in the document tree, and each
service (`CustomerServiceFlow`) a subfolder inside it, so uploads made in the
context of a client land in a predictable place:

```
<parent folder chosen by the org, e.g. "Clientes">/
  Maria Souza (123.456.789-00)/
    Abertura de empresa/
    Declaração IR 2026/
```

The client ↔ document link (`customer_documents`) stays the source of truth for
"which documents belong to this client". Folders are a filing convenience, not
the ownership model.

## Goals

- Org-level opt-in setting (off by default) with a configurable parent folder.
- New client → folder created automatically (same transaction).
- New service for a client → subfolder created inside the client's folder (same transaction).
- Turning the setting on creates folders for **existing** clients and their
  existing services (background catch-up).
- Uploading from the client page saves into the client's folder and links the
  document to the client.
- Uploading from a service step saves into the service's folder, attaches it to
  the step (as today) **and** links it to the client (today it doesn't).

## Non-goals

- Moving existing documents into client/service folders. Existing documents stay
  where they are; only new uploads (or manual moves by users) go in the folders.
- Moving existing client folders when the parent folder setting changes. The
  system never moves folders or documents on its own.
- Retroactively linking documents already attached to service steps to their
  client (no real data yet; only new step uploads get linked).
- Restricting uploads so client documents can *only* live in the client folder.
- Changing department-based access rules. Client folders are ordinary folders;
  admins may restrict them by department like any other folder.

## Anti-goals (would make this a failure even if it works)

- Two sources of truth: moving a document in/out of a client folder must **not**
  link/unlink it; linking an existing document must **not** move it.
- A client existing without a folder (while the setting is on and the catch-up
  has finished) because folder creation failed silently.
- The catch-up blocking the request that turns the setting on, or failing all-or-nothing.

## Constraints (from the current code)

- `document_folders` has a unique index on `(organization_id, parent_folder_id, name)`
  among **live** (non-trashed) folders (`folder-name-conflict.ts`) → names must be
  de-duplicated against live siblings only.
- Trashing a folder (`DeleteFolderUseCase`) recursively trashes all its subfolders
  and documents.
- `CreateFolderUseCase` requires `createdByUserId`.
- Uploads today are three web calls (upload file → `POST documents` → link);
  not one transaction.
- Events go through the transactional outbox (`PublishEventMessageUseCase`,
  `CUSTOMER_EXCHANGE`), so publishing inside a transaction is safe.
- Multi-tenancy rules in CLAUDE.md: every query scoped by `organizationId`, never
  trust ids from the body.
- Schema changes only via new migrations; `schema-drift.spec.ts` must pass.

## Approaches considered

1. **Background catch-up via event queue + synchronous folder creation for new
   records (chosen).** Enabling the setting saves it and publishes an event; a
   listener creates missing folders idempotently. New clients/services get their
   folder inside their own create transaction. One shared "ensure folder" use case
   serves both. Trade-off: a few seconds after enabling, older clients may not
   have folders yet.
2. **Catch-up inside the enabling request.** Simpler, immediate; times out for
   orgs with thousands of clients and fails all-or-nothing.
3. **Lazy creation on first upload.** Cheapest; existing clients wouldn't show a
   folder until used, which contradicts the requirement.

Settings storage, also decided: a dedicated **`customer_settings`** table owned
by the customers module, rather than columns on `organizations` (keeps the core
table free of module data) or a generic key-value `organization_settings` table
(untyped JSON, no FK to the parent folder).

## Decided design

### Data model (one migration)

- `customer_settings`
  - `organization_id` UUID PK, FK → `organizations`
  - `client_folders_enabled` BOOLEAN NOT NULL DEFAULT false
  - `client_folders_parent_folder_id` UUID NULL, FK → `document_folders` (ON DELETE SET NULL)
  - `created_at`, `updated_at`
  - No row = setting off.
- `customers.folder_id` UUID NULL, FK → `document_folders` (ON DELETE SET NULL), indexed.
- `customer_service_flows.folder_id` UUID NULL, FK → `document_folders` (ON DELETE SET NULL), indexed.

### Setting

- `GET` / `PUT organizations/:orgId/customers/settings`, guarded with the org guards;
  read needs `customers.read`, update needs `settings.edit`.
- When enabling, `client_folders_parent_folder_id` is required and must belong
  to the org (validated server-side, not trusted from the body).
- Enabling (off → on) publishes `customer.folders.backfill_requested` with
  `{ organizationId, requestedByUserId }`.
- Changing the parent folder while on affects **new** clients only; existing
  client folders stay where they are (no automatic moves). The UI says so:
  "Novos clientes serão criados na nova pasta". No backfill is triggered.
- A "Recriar pastas" action (requires `settings.edit`) republishes the backfill
  event; because ensure is idempotent it only fills gaps (e.g. after failures).
- Disabling stops creating new folders. Existing folders and `folder_id`s are kept.

### Protecting the parent folder

- While the setting is on, the configured parent folder **and every ancestor of
  it** cannot be trashed (trashing is recursive, so trashing an ancestor would
  trash the parent). `DeleteFolderUseCase` rejects with 409 and a pt-BR message,
  e.g. "Esta pasta é usada como pasta de clientes. Desative a opção em
  Configurações > Clientes para excluí-la."
- Moving or renaming the parent folder is allowed (it keeps its id).
- Once the setting is off, the folder can be trashed normally. Re-enabling
  requires choosing a live parent folder.
- Because a live parent is guaranteed while on, folder creation inside the
  create-customer/create-service transactions is expected to succeed; a failure
  there fails the create (no silent client-without-folder).

### Folder naming

- Client folder: `"<name>"`, or `"<name> (<document>)"` when the client has a CPF/CNPJ.
- Service folder: the `CustomerServiceFlow.name`.
- On a name clash under the same parent: append ` (2)`, ` (3)`, … *(builder's call
  on the exact scheme, as long as it's deterministic and respects the unique index.)*

### Ensure-folder use cases

- `EnsureCustomerFolderUseCase({ organizationId, customerId, userId }, tx)`:
  no-op if the setting is off/has no parent, or if `customer.folderId` points to an
  existing folder — **including one in the trash** (treated as present, so restoring
  it from the trash just works and no duplicate is created). Only when `folderId` is
  null (never created, or purged → `ON DELETE SET NULL`) does it create the folder
  under the parent and save `customers.folder_id`.
- `EnsureServiceFlowFolderUseCase({ organizationId, customerServiceFlowId, userId }, tx)`:
  ensures the client folder first, then the service subfolder; saves
  `customer_service_flows.folder_id`.
- Both are idempotent (safe for retries and for the backfill), and run with a row
  lock on the customer / service flow to avoid duplicate folders under concurrency.
- Folders are created through the existing folder-creation logic (departments
  resolution, audit), with `createdByUserId` = the acting user (for backfill: the
  user who enabled the setting).

### Hooks into existing flows

- `CreateCustomerUseCase` → calls `EnsureCustomerFolderUseCase` in its transaction.
- `CreateCustomerServiceFlowUseCase` → calls `EnsureServiceFlowFolderUseCase` in its transaction.
- Backfill listener: for the org, iterate customers (in batches) and their
  non-deleted service flows, calling the ensure use cases. Each client in its own
  transaction, so one failure doesn't roll back the rest; failures are logged
  and the admin can re-run via "Recriar pastas". Re-running is safe.

### Uploads

- **Client page (new):** the documents section gets an "Enviar documento" action
  next to "Vincular documento". It uploads into the client's folder (or asks for
  a folder when the client has none) and links the document to the client.
- **Service step:** "Enviar novo" defaults to the service folder (picker hidden
  or pre-selected when one exists), attaches to the step as today, and also
  creates the `customer_documents` link.
- Server side: add an optional `customerId` to the create-document flow (or a
  dedicated "upload for customer" endpoint) so the document creation and the
  client link happen in **one transaction**, instead of a second web call.
  *(Builder's call which of the two; must stay org-scoped and require
  `customers.link_documents` when `customerId` is given.)*

### Renames and deletes

- Renaming a client or service does **not** rename its folder *(my call: folders
  may have been renamed by users; keep it simple — revisit if asked)*.
- Deleting a client or service leaves its folder and documents untouched.
- A trashed client/service folder counts as present. While it's in the trash,
  uploads for that client/service fall back to the folder picker. After it's
  purged, the next ensure call (or "Recriar pastas") creates a new one.

### Frontend

- Settings screen (pt-BR) for the option and the parent-folder picker, showing
  "Criando pastas…" while the backfill runs is nice-to-have, not required.
- Client details shows a link to the client's folder when it exists.

## Left to the builder

- Exact de-duplication suffix scheme.
- Endpoint shape for "create document + link to customer" in one transaction.
- Batch size and whether the backfill reports progress.
- Where the settings screen lives in the web app's settings navigation.

## Testing

- Use-case specs with `createTestModuleBuilder`: ensure-folder idempotency, name
  clashes, setting off/no parent, trashed folder not duplicated, purged folder
  recreated, cross-org parent rejected.
- Delete-folder: trashing the configured parent or an ancestor is rejected while
  on, allowed when off; trashing unrelated folders unaffected.
- Changing the parent doesn't move existing client folders.
- Create customer / create service flow create folders when on, not when off.
- Backfill: creates missing folders, skips existing, doesn't move documents,
  survives a failing client.
- Upload-for-customer: document + link in one transaction; rolled back together.
- `schema-drift.spec.ts` passes with the new migration.
