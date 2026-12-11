# i18n Documents, Signatures (sender) and Approvals (PR 5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Everything a member does with documents works in pt-BR and English. That covers the explorer, upload, versions, folders, trash, important dates and OCR suggestions, comments, document types, sending and managing signature requests, and approval workflows and their settings.

**Architecture:** The same building blocks as the merged signing (#105), portal (#109) and auth (#112) PRs:
- `AppException` with `errors.*` keys.
- DTO messages as `validation.*` keys.
- `{{t}}` e-mails, with the locale resolved at send time.
- next-intl with full keys and typed `Record<…, MessageKey>` maps.
- `useDateFnsLocale()` for dates.

The language of *document content* (OCR, full-text search, date extraction from text) is not the UI language and stays Portuguese.

**Tech Stack:** NestJS, Sequelize, Handlebars, next-intl, zod, date-fns, `@doc-era/i18n`.

**Spec:** `docs/superpowers/specs/2026-12-10-i18n-foundation-design.md`, Migration order item 5 "Documents / folders / trash / OCR", plus the sender-side signing deferred by PR 2. Conventions and area status: `documentation/i18n.md`.

## Global Constraints

- **Locales and catalogs:**
  - Locales are exactly `pt-BR` and `en`. pt-BR is the source of truth.
  - Every key exists in both catalogs with the same ICU arguments, and no string is empty.
  - `pnpm --filter @doc-era/i18n test && pnpm --filter @doc-era/i18n check` pass after every task.
- **Using keys:** keys are always used in full, never as partial keys or by concatenation. Plurals and sentence fragments become ICU messages. Enum values map to labels through typed `Record<…, MessageKey>` maps.
- **Namespaces:**
  - New `documents` namespace: explorer, documents, versions, folders, trash, dates, comments and document types.
  - New `workflows` namespace: approvals, policies and roles.
  - Register both in `packages/i18n/index.js` and `index.d.ts`, in the task that first needs them.
  - Sender-side signature UI goes under `signing.sender.*` (the existing namespace).
  - Shared design-system defaults go under `common.*`.
  - API errors go under `errors.<area>.*` (`documents`, `folders`, `trash`, `dates`, `comments`, `documentTypes`, `workflows`, `signing` for the sender side). DTO messages go under `validation.<area>.*`; reuse existing keys when the pt text is identical.
- **API errors:** `AppException(status, 'errors.…', params?)` with the **same HTTP status as today**. The response keeps `message` and adds `code`. Success messages in response bodies use `I18nService.t(requestLocale(req), …)`.
- **Text quality:** existing pt-BR wording stays exactly as today. English is natural, product-quality copy.
- **Dates and numbers:**
  - No date-fns pattern may contain literal words (`'de'`, `'às'`). Use locale tokens (`P`, `PP`, `PPP`, `p`) with `useDateFnsLocale()`.
  - Numbers and sizes are formatted with the active locale, never a hardcoded `"pt-BR"`.
- **Content language stays Portuguese:** tesseract `'por'`, the Postgres `'portuguese'` text search configuration, and the Portuguese keyword and month lists in `parse-text-dates`. Record this in the docs.
- **Out of scope (later "remaining org areas"):** the home dashboard (`dashboard/*` API and web), the audit area (export, compliance report, the stored audit actor name `'Limpeza automática da lixeira'`), customers, members, billing, settings pages other than catalogs and signatures, and `app/admin/**`.
- **Lint:** each task adds the directories it fully migrated to `MIGRATED_I18N_DIRS` in `apps/web/eslint.config.mjs`. For `{...register()}` use the same `callees.exclude` override pattern as the auth directories.
- **Running work:**
  - Node 22.
  - API specs use `createTestModuleBuilder`, never `AppModule`. Run them with `S3_ENDPOINT=http://127.0.0.1:1 npx jest --maxWorkers=2 <paths>`. Another session may share the test DB, so re-run once if a run fails on a DB connection.
  - Memory is tight: one heavy command at a time, no dev servers or browsers, and `pnpm --filter web build` once per web task.

## Review Focus

1. **Folder upload error report:** a folder upload with failures shows its per-file error report (`use-folder-upload.ts`: "Pasta raiz: …", "Geral", reasons) in the active language, with ICU params instead of concatenation. Pinned in Task 2.
2. **Access-denied reasons:** these come from `check-document-access` (shown through the permissions guard's read-only message and in accept-suggested-date). They are translated by request language, and the 403 status is unchanged. Pinned in Task 3.
3. **Date reminder e-mail:** it arrives in the recipient's language, with the date as "12 de março de 2026" / "March 12, 2026" and correct hour/day/month plurals. Pinned in Task 4.
4. **Signature status labels:** a request's status reads the same in the list, the card, the badge and the batch page, from one typed map. pt keeps today's wording. Pinned in Task 8.
5. **Count plurals:** comments, signatures found, files uploaded and items in trash read correctly for 0, 1 and n in both languages. Pinned in the owning tasks (2, 3, 5, 8).

---

## File Structure

```
packages/i18n/messages/{pt-BR,en}/{documents,workflows}.json         new namespaces
packages/i18n/messages/{pt-BR,en}/{common,errors,validation,emails,signing}.json   extended
apps/web/src/components/{de/index.tsx,ui/{dialog,sheet,breadcrumb,date-picker}.tsx}   shared defaults
apps/web/src/lib/{baseUtils,signatureUtils}.ts, components/signatures/status.ts
apps/web/src/components/documents/**, folders/**, trash/**, comments/**, document-types/**, signatures/**, workflows/**, settings/catalogs/**, settings/SignatureSettings.tsx
apps/web/src/app/dashboard/[orgId]/{documents,trash,approvals,signatures}/**
apps/web/src/hooks/api/{documents,folders,versions,trash,document-types,dates,comments,signatures,workflows,storage}/**
apps/api/src/modules/organizations/modules/{documents,document-workflows,document-intelligence,document-signer}/**
apps/api/src/modules/email/{emails/dateNotification.useCase.ts,templates/date-notification/*}
documentation/i18n.md
```

---

### Task 1: Shared defaults, formatting helpers, explorer, viewer and search

**Files:**
- Web shared: `components/de/index.tsx` (`PanelError`, the no-access text, `InlineError`), `components/ui/{dialog,sheet}.tsx` (sr-only "Fechar"), `ui/breadcrumb.tsx` ("Mais"), `ui/date-picker.tsx` (placeholder), `lib/baseUtils.ts` `formatBytes`, `hooks/use-product.ts` `PRODUCTS_ERROR_MESSAGE`, `components/guards/ProductGuard.tsx`.
- Web area: `app/dashboard/[orgId]/documents/page.tsx`, `components/documents/{explorer,preview,search}/**`.
- API: `search-documents-query` DTO messages.

**Interfaces:**
- `formatBytes(bytes: number, locale: string): string` uses `Intl.NumberFormat(locale)` and localized unit names from keys. The callers in the files above pass `useLocale()`. Replace every `Intl.NumberFormat("pt-BR")` (in `documents/page.tsx`, `FolderTree`, `FolderContents`, `tree-utils`) with the locale-aware form.
- Shared defaults use `common.*` keys. Components that render outside the provider are not expected here; every one of these is rendered inside the app.
- `MIGRATED_I18N_DIRS` gains `src/components/de/**`, the touched `src/components/ui/*` files, `src/components/documents/{explorer,preview,search}/**` and `src/app/dashboard/[orgId]/documents/**`.

- [ ] **Step 1:** Move strings; locale-aware numbers and sizes; DTO keys.
- [ ] **Step 2: Verify:**
  - web lint;
  - `pnpm --filter web exec tsc --noEmit`;
  - `pnpm --filter api exec tsc --noEmit`;
  - the search DTO spec, if one exists;
  - i18n test and check;
  - a pt-literal grep over the migrated paths;
  - `pnpm --filter web build`.
- [ ] **Step 3: Commit** `feat(web): shared defaults, explorer and search in pt-BR and English (i18n documents 1/10)`

### Task 2: Documents, upload and versions

**Files:**
- API: `documents/useCases/{create-document,delete-document,delete-version,move-document,update-document,upload-version}*`, their DTOs (`create-document` 13, `update-document` 6, …).
- Web: `components/documents/dialogs/{CreateDocumentDialog,EditDocumentDialog,DeleteDocumentDialog,UploadVersionDialog}.tsx`, `DocumentUploadDropzone.tsx` (also used by the customer upload dialogs), `DocumentDetailsPanel/{VersionHistorySection,VersionItem,DeleteVersionDialog,DocumentTypesSection,SignatureSection}.tsx`.
- Hooks: `hooks/api/{documents,versions,storage}/**`, `hooks/use-folder-upload.ts`.

**Interfaces:**
- zod schemas become factories memoized on `t`, using the `Translate` type in `apps/web/src/i18n/translate.ts`.
- Hook toasts and fallbacks use `useTranslations()` inside the hook. The API `data.message` still takes precedence over the fallback.
- `use-folder-upload.ts` error-report items become key + params, rendered at display time (review focus 1).

- [ ] **Step 1: Failing tests:** existing API specs assert `{ status, code }`. One HTTP-level spec (pattern `apps/api/src/modules/users/modules/auth/auth-errors.http.spec.ts`) checks one documents error in `en` and pt with no header.
- [ ] **Step 2: Run, verify RED.**
- [ ] **Step 3: Implement** the API, web and hooks changes.
- [ ] **Step 4: Verify:**
  - the touched API specs and `src/modules/organizations/modules/documents`;
  - api tsc and lint:ci;
  - web lint and tsc;
  - i18n test and check;
  - grep;
  - `pnpm --filter web build`.
- [ ] **Step 5: Commit** `feat: documents, upload and versions in pt-BR and English (i18n documents 2/10)`

### Task 3: Folders, trash and access reasons

**Files:**
- API: `documents/useCases/folders/**` (move 7, delete 5, update 3, create 2, `folder-name-conflict`), `trash/**` (`permanent-delete`, `restore`, `trash-access`), `check-document-access.useCase.ts` (6 `reason` strings) plus `guards/organization-permissions.guard.ts` (`readOnlyMessage(access.reason)`), `list-trash.useCase.ts:191`, folder DTOs.
- Web: `components/folders/**` (dialogs, upload dropzone and progress), `components/departments/AssignDepartmentsDialog.tsx` if it is folder-scoped, `components/trash/**`, `app/dashboard/[orgId]/trash/**`, `hooks/api/{folders,trash}/**`.

**Interfaces:**
- **Access reasons:** `check-document-access` returns a `reasonCode` (`errors.documents.access.*` key) instead of pt text. The guard and accept-suggested-date throw `AppException(403, reasonCode)` (review focus 2).
- **Trash item name:** `list-trash` returns `versionNumber` instead of the `` `Versão ${n}` `` name. The web renders `documents.trash.versionName`.
- **Plurals:** `TrashList` drops the `TYPE_NOUN` sentence-building in favour of ICU `select`/`plural`.

- [ ] **Step 1: Failing tests:**
  - specs assert codes;
  - the guard returns 403 with `errors.documents.access.*` and English text under `Accept-Language: en`;
  - `list-trash` returns `versionNumber`.
- [ ] **Step 2: Run, verify RED.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify:** the same list as Task 2, plus `src/modules/organizations/guards` specs.
- [ ] **Step 5: Commit** `feat: folders and trash in pt-BR and English (i18n documents 3/10)`

### Task 4: Important dates, OCR suggestions and the date reminder e-mail

**Files:**
- API:
  - `documents/useCases/{dates,date-notifications,suggested-dates}/**` and their DTOs;
  - `document-intelligence/**` user-facing exceptions;
  - `parse-text-dates.useCase.ts` `suggestLabel()`;
  - `documents/tasks/send-date-notifications.task.ts`;
  - `email/emails/dateNotification.useCase.ts` and `email/templates/date-notification/{html.hbs,text.txt}`.
- Web: `components/documents/dates/**`, `DocumentDetailsPanel/ImportantDatesSection.tsx`, `hooks/api/{dates,date-notifications,suggested-dates}/**`.

**Interfaces:**
- **Date reminder e-mail:**
  - The locale comes from `localeForUser(recipientId)` at send time.
  - The subject is `emails.documents.dateReminder.subject` with `{label}` and `{documentName}`.
  - The date is formatted with `formatDate` from `@doc-era/i18n` in the recipient's locale and the organization's `timezone`.
  - `getNotificationText()` is replaced by an ICU plural key (hours/days/months).
  - Copy the wrapper and template pattern from `emails/authEmails` / `emails/portal*` (`{{t}}`, `{{tStrong}}`, `{{tUpper}}`).
- **Suggested-date labels** are stored in the organization's default language. `suggestLabel()` returns a code (`dueDate`, `deadline`, `expiry`, `delivery`, `renewal`, `termination`). The caller stores `I18nService.t(localeForOrganization(orgId), 'documents.suggestedDates.labels.<code>')`. Existing rows are untouched.
- **Dates:** `DocumentDatesManager`, `ImportantDatesSection` and `ResolveDateDialog` patterns become locale tokens. The `DateNotificationsManager` `UNIT_LABELS` become a typed key map plus ICU plural.

- [ ] **Step 1: Failing tests:**
  - specs assert codes;
  - the date e-mail is English for an `en` user, with an English date and plural, and pt is unchanged (review focus 3);
  - `suggestLabel` in an `en` org stores the English label.
- [ ] **Step 2: Run, verify RED.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify:** the same list as Task 2, plus `src/modules/email` and `document-intelligence` specs.
- [ ] **Step 5: Commit** `feat: important dates, OCR suggestions and reminders in pt-BR and English (i18n documents 4/10)`

### Task 5: Comments and document types

**Files:**
- API: `documents/useCases/comments/**`, `documents/useCases/document-types/**` and their DTOs (`list-comments-query` 9, `document-types/list-…-query` 5, …).
- Web: `components/comments/**`, `components/document-types/**`, `components/settings/catalogs/DocumentTypesCard.tsx`, `hooks/api/{comments,document-types}/**`.

**Interfaces:** comment counts use ICU plural (review focus 5). The settings catalogs page is migrated only for its document-types card; the workflow cards are Task 10.

- [ ] **Step 1: Failing tests:** specs assert codes.
- [ ] **Step 2: Run, verify RED.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify:** the same list as Task 2.
- [ ] **Step 5: Commit** `feat: comments and document types in pt-BR and English (i18n documents 5/10)`

### Task 6: Signatures API, sender side

**Files:** `apps/api/src/modules/organizations/modules/document-signer/`:
- `useCases/{authenticate-and-sign,create-signature-request,create-signature-batch,cancel-signature-request,decrypt-protected-pdf,generate-signed-document,get-signature-request,get-signature-batch,list-signed-versions,validate-signed-document}*`, `useCases/signature-images/*`;
- DTOs `{create-signature-request,create-signature-batch,sign-document,list-signature-requests-query,cancel-signature-request,decline-signature}.dto.ts`;
- `services/certificate-revocation-checker.service.ts`, but only if its messages reach the user through the A1-certificate sign path (check, and say so in the report).

**Interfaces:**
- Keys go under `errors.signing.*` and `validation.signing.*`, reusing the existing keys where the pt text is identical.
- **Signed file name:** `generate-signed-document` builds its `originalFilename` prefix (`documento-assinado-…`) from `pdf.fileName.signedPrefix` in the organization's default language. This is the same rule as the signed PDF.
- `decrypt-protected-pdf` user-facing English messages also become keys.

- [ ] **Step 1: Failing tests:**
  - specs assert codes;
  - an HTTP spec checks one sender error (e.g. a create-signature-request validation error) in `en` and pt;
  - the signed file name is English for an `en` org.
- [ ] **Step 2: Run, verify RED.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify:**
  - `src/modules/organizations/modules/document-signer` specs;
  - api tsc and lint:ci;
  - i18n test and check;
  - `grep -rnE "Exception\('[^']*[À-ú]|message: '[^']*[À-ú]" apps/api/src/modules/organizations/modules/document-signer` returns nothing.
- [ ] **Step 5: Commit** `feat(api): sender-side signing errors in pt-BR and English (i18n documents 6/10)`

### Task 7: Signatures web: request and signing dialogs

**Files:** `components/documents/signatures/{CreateSignatureRequestDialog,BatchSignatureRequestDialog,SignersManager,ClientSignerPicker,DocumentSelector,SignDocumentDialog,SignaturePositionSelectorClient}.tsx`, `hooks/api/signatures/**` (not `external/`).

**Interfaces:**
- Keys go under `signing.sender.dialogs.*`. The existing `signing.sender.language*` keys from PR 2 stay as they are.
- zod schemas become factories.
- After this task, `components/documents/signatures/**` is **not** fully migrated (Task 8 finishes it). Add only the files migrated here to `MIGRATED_I18N_DIRS`, file by file.

- [ ] **Step 1:** Move strings.
- [ ] **Step 2: Verify:** web lint and tsc, i18n test and check, grep, `pnpm --filter web build`.
- [ ] **Step 3: Commit** `feat(web): signature request dialogs in pt-BR and English (i18n documents 7/10)`

### Task 8: Signatures web: cards, lists, pages and status maps

**Files:**
- `components/documents/signatures/{SignatureRequestCard,SignatureRequestsSection,SignerStatusBadge}.tsx` and the rest of that directory;
- `DocumentDetailsPanel/ViewSignaturesDialog.tsx`;
- `components/signatures/**` (`SignaturesShell`, `status.ts`);
- `lib/signatureUtils.ts`;
- `components/settings/SignatureSettings.tsx`;
- `app/dashboard/[orgId]/signatures/**` (list, batches, batch detail).

**Interfaces:**
- **One status map:** a single typed module (keep `components/signatures/status.ts` as the home) maps request, signer and flow status to keys. It replaces the duplicated maps in `lib/signatureUtils.ts` and the pages (review focus 4). pt wording keeps today's text per screen; if two screens used different pt words for the same status, keep both as separate keys and note it in the report.
- `` `${n} de ${total}` `` becomes ICU. The `'às'` patterns become locale tokens.
- `SignaturesShell` is also used by `notifications/page.tsx` and the `admin/dashboard/*` pages. Keep its props.
- `MIGRATED_I18N_DIRS` gains `src/components/documents/signatures/**` (now complete), `src/components/signatures/**` and `src/app/dashboard/[orgId]/signatures/**`.

- [ ] **Step 1:** Move strings and consolidate the status maps.
- [ ] **Step 2: Verify:** web lint and tsc, i18n test and check, grep, `pnpm --filter web build`.
- [ ] **Step 3: Commit** `feat(web): signature lists, cards and pages in pt-BR and English (i18n documents 8/10)`

### Task 9: Approvals

**Files:**
- API: `document-workflows/useCases/` approval use cases (`approve-step` 7, `reject-step` 7, `initiate-approval-workflow` 6, list and get) and their DTOs (`list-workflows-query` 5, …).
- Web: `components/workflows/approvals/**`, `DocumentDetailsPanel/{VersionApprovalSheet,VersionApprovals}.tsx`, `app/dashboard/[orgId]/approvals/**`, `hooks/api/workflows/approvals/**`.

**Interfaces:** create the `workflows` namespace. `ApprovalStatusBadge` uses a typed status map.

- [ ] **Step 1: Failing tests:** specs assert codes, and one HTTP spec checks an approval error in `en` and pt.
- [ ] **Step 2: Run, verify RED.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify:** `src/modules/organizations/modules/document-workflows` specs, api tsc and lint:ci, web lint and tsc, i18n test and check, grep, `pnpm --filter web build`.
- [ ] **Step 5: Commit** `feat: approvals in pt-BR and English (i18n documents 9/10)`

### Task 10: Approval policies and roles + docs

**Files:**
- API: `document-workflows/useCases/` policies and roles (`create-approval-policy` 6, `assign-role` 6, the rest), DTOs (`create-approval-policy` 17, `update-approval-policy` 7, `list-approval-policies-query` 6, …), the success messages in `delete-role:84`, `remove-role-from-member:71` and `delete-approval-policy:62`, and the `validate-policy:102` warning (ICU with `{roleName}`).
- Web: `components/workflows/{policies,roles}/**`, the rest of `components/settings/catalogs/**`, `hooks/api/workflows/{policies,roles}/**`, `WorkflowsFeatureGate`.
- Docs: `documentation/i18n.md`.

**Interfaces:**
- Success messages use `I18nService.t(requestLocale(req), 'workflows.api.*')`.
- `documentation/i18n.md` "Status das áreas" marks documents done and lists the content language that stays pt (OCR `'por'`, search `'portuguese'`, date-extraction keywords) and what was deferred (home dashboard, audit, the stored audit actor name, other org areas).

- [ ] **Step 1: Failing tests:** specs assert codes, and the success message is English under `Accept-Language: en`.
- [ ] **Step 2: Run, verify RED.**
- [ ] **Step 3: Implement**, then update the docs.
- [ ] **Step 4: Verify:** the same list as Task 9, and confirm `git diff --stat` includes `documentation/i18n.md`.
- [ ] **Step 5: Commit** `feat: approval policies and roles in pt-BR and English (i18n documents 10/10)`

**Manual check (PR body):** as an `en` member:
- Browse folders; upload a file and a folder, including a failing file; create, edit and delete a document; upload a version.
- Trash and restore.
- Add an important date and a reminder; get the reminder e-mail in English (MailHog).
- Accept an OCR suggestion.
- Comment; assign a document type.
- Send a signature request and a batch; view and cancel them.
- Start and approve an approval.
- Edit a policy and a role.

Then switch to pt and spot-check that the wording is unchanged.
