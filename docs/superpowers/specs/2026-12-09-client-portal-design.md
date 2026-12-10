# Portal do cliente — design

Date: 2026-12-09 · Status: draft (builder check done), awaiting approval

## Intent

Orgs with the **Clientes** product manage their clients (`Customer`) inside Doc
Era, but every interaction with the client still happens outside it (email,
WhatsApp, paper). The portal lets the org's own clients log in and do their part
themselves: see the documents the firm shares with them, upload documents the
firm asks for, sign documents, and (later) handle tasks such as "pay this guia by
the 20th" with reminders as the due date approaches.

Example: Maria is a client of an accounting firm (Firma A). Firma A shares her
DAS guia in the portal, asks her for "extrato de março", and sends her a contract
to sign. Maria logs in at `firma-a.<portal-domain>`, downloads the guia, uploads
the extrato against the request, and signs the contract.

## Goals

- One portal per org at `<org_slug>.<portal-domain>`.
- One client login per org: the same person (same CPF) who is a client of two
  orgs has two independent logins, one per org. Nothing is shared across orgs.
- Login with **CPF/CNPJ + password**, resolved within the org from the host.
- Clients see **only** documents explicitly shared with them ("visível no
  portal" toggle, off by default).
- The firm can request documents from a client; the client uploads against the
  request; the file lands in the client's folder and is linked to the client.
- Clients sign documents sent to them from inside the portal (logged-in session
  replaces the emailed 6-digit code step).
- Later: tasks with due dates and reminders, optionally attached to a document.

## Non-goals

- A global client identity across orgs, or an org switcher in the portal.
- Open self-signup. Accounts exist only by invitation from the org.
- Clients editing their own registration data (name, CPF, dynamic fields).
- Client ↔ firm chat/messaging.
- Exposing service flows, financial entries, or internal comments to clients.
- Custom domains per org (e.g. `portal.firma-a.com.br`). Possible later.

## Anti-goals (failure even if it "works")

- Any path by which a client sees data of another org or another client.
- Any document becoming visible to a client without a member explicitly sharing it
  (existing `customer_documents` links were made with no portal in mind).
- A client token that passes any member/admin guard, or a member token that
  passes portal guards.
- Weaker signing evidence than the current external flow.

## Constraints and current state

- **Clients are data only today.** `customers` (org-scoped, `document` = CPF/CNPJ
  unique per org, `email` optional, `folder_id` from the client-folders work)
  has no credentials and no link to `users`.
- **Auth** has two sessions: `de_at` (user) and `de_admin_at` (admin), httpOnly,
  `Domain=COOKIE_DOMAIN`, JWT audiences separate user vs admin
  (`shared/auth/jwt-config.ts`, `shared/auth/auth-cookies.ts`). The global
  `CsrfGuard` checks cookie-authenticated writes (double-submit `de_csrf`).
- **External signing** (`document-signer/useCases/*-by-token`,
  `execute-external-signature.useCase.ts`): access token in the email link →
  6-digit email code → 15-min session token → **biometric verification
  required** (`signer.biometricVerificationId`) → CPF check → signature with
  `SignatureAuthMethod.EXTERNAL_EMAIL_CODE`. Signers are identified by email; they
  have no link to `customers`.
- **Service flows** already have expected documents per step
  (`service_flow_step_documents`: name, required) and uploads per client step
  (`customer_service_flow_step_documents`).
- `organizations` has **no slug**.
- `document_versions.uploaded_by_user_id` is NOT NULL → uploads by a client need a
  different uploader column.
- `audit_logs` actor is `userId`/`memberId` → client actions need a client actor.
- CORS uses a fixed allow-list (`shared/cors/get-cors-origin.ts`).
- Web is on Vercel. **Wildcard domains on Vercel require the (sub)domain's
  nameservers to point to Vercel** — see "Infra".
- Schema changes only through new migrations; schema drift spec must pass.

## Approaches considered

**A. Separate Next app `apps/portal` + same-origin proxy — chosen.**
New app in the monorepo, its own Vercel project on `*.<portal-domain>`. The
browser only talks to `firma-a.<portal-domain>`; Next route handlers proxy
`/api/*` to the Nest API. The session cookie is host-only on the firm's portal
host, so it cannot reach another firm's portal by construction; no wildcard CORS;
`COOKIE_DOMAIN` unchanged; no member-app code ships to clients. Cost: second
Vercel project and some duplicated setup (Tailwind/Shadcn, HTTP client).

**B. Portal inside `apps/web`, host-routed by middleware.** One deploy, direct
component reuse, but one bundle serves members and clients, a middleware mistake
exposes member routes on a client host, and the parent-domain `de_at` cookie is
sent to every portal host. Rejected: isolation by care, not by construction.

**C. Separate portal API service.** Rejected: duplicates signing, storage and
document logic for no isolation gain; the guard + query scoping do that job.

## Design

### Tenant resolution

- New `organizations.slug` (unique, lowercase `[a-z0-9-]`, 3–40 chars, reserved
  list: `www`, `api`, `app`, `admin`, `portal`, `hml`, `static`, `mail`, …).
  Migration backfills from the org name (slugified, de-duplicated with suffix).
  Members with org-settings permission can change it (warn: old links break).
- `apps/portal` middleware extracts the slug from the `Host`
  (`<slug>.<PORTAL_BASE_DOMAIN>`); unknown/disabled slug → generic "portal não
  encontrado" page (same response for "doesn't exist" and "disabled", so slugs
  can't be probed for status).
- The proxy forwards to the API with `X-Portal-Slug: <slug>`. The API never
  trusts it alone: the portal guard requires the token's `organizationId` to
  equal the org resolved from the slug, and every query is scoped by the token's
  `organizationId` **and** `customerId`.

### Enabling the portal (org side)

- Portal is available only when the Clientes product is active
  (`CheckCustomerProductActiveUseCase`) **and** `customer_settings.portal_enabled`
  is true (new column, default false).
- If the product lapses or the portal is disabled: login and all portal routes
  return the "portal não encontrado/indisponível" response; accounts and shares
  are kept.
- New org permissions (added to the default permission sets that already hold
  customer management):
  - `customers.portal_manage` — enable portal, invite/revoke client accounts.
  - `customers.portal_share` — toggle document visibility, create/review document
    requests (and tasks, phase 4).

### Client accounts and auth

- New table `customer_accounts`: `id`, `organization_id`, `customer_id` (unique),
  `email` (invite/reset target, copied from the client at invite time and
  editable), `password_hash`, `status` (`invited` | `active` | `disabled`),
  `invited_by_member_id`, `invited_at`, `activated_at`, `last_login_at`,
  `last_password_changed_at`, `failed_login_count`, `locked_until`,
  `representative_name` + `representative_cpf` (required when the client's
  document is a CNPJ; null for CPF clients), timestamps.
  Plus a token table (or columns) for invite/reset tokens (hashed, single-use,
  expiring: invite 7 days, reset 1 hour).
- **Invite**: from the client page, a member with `customers.portal_manage`
  clicks "Convidar para o portal". Requires the client to have `document`
  (CPF/CNPJ) and an email. For CNPJ clients the member also fills the legal
  representative's name and CPF (decided: one login per company, held by its
  representative). Email links to
  `firma-a.<portal-domain>/ativar?token=…` where the client sets a password.
- **Login**: `POST /portal/auth/login { document, password }` + slug. Lookup:
  org by slug → customer by normalized `document` within org → account. Same
  error message for every failure. Throttled per IP and per (org, document);
  lockout after N failures (builder picks N/duration, e.g. 5 / 15 min).
- **Token**: JWT with new audience `portal`, claims `sub=accountId`,
  `org=organizationId`, `cust=customerId`. Strategy rejects if account not
  `active`, customer deleted/inactive, org portal disabled, or token issued
  before `last_password_changed_at`. User/admin strategies already reject other
  audiences; the portal strategy rejects `user`/`admin`.
- **Cookie**: `de_portal_at`, httpOnly, Secure, `SameSite=Lax`, **no Domain
  attribute** (host-only). The API sets it; the proxy passes `Set-Cookie` through
  unchanged so it lands host-only on `firma-a.<portal-domain>`.
- **CSRF**: portal writes use the same double-submit scheme with a host-only
  `de_portal_csrf` cookie; `hasAuthCookie` / `CsrfGuard` learn the portal cookie.
- Forgot/reset password, logout, change password — same shape as member auth.
- Changing a client's CPF/CNPJ in the org changes their login identifier; the UI
  warns about this when the client has an active account.
- Revoking (`disabled`) immediately invalidates sessions (strategy check).
- Deleting a client disables its account.

### API layout

New module `src/modules/portal/` (not under `organizations/:orgId`), with
`PortalAuthGuard` + `@GetPortalSession()` decorator giving
`{ accountId, organizationId, customerId }`. Sub-modules: `auth`, `documents`,
`requests`, `signatures`, `tasks`. Org-side management endpoints live under
`organizations/:orgId/customers/...` with the usual guards. The org-guard route
sweep spec must keep passing; add an equivalent sweep asserting every
`/portal/*` route (except auth entrypoints) uses `PortalAuthGuard`.

### Phase 1 — foundations + shared documents

- Slug, portal settings, permissions, `customer_accounts`, invite/activation,
  login/logout/reset.
- `customer_documents.visible_in_portal` (bool, default false),
  `portal_version_id` (the shared `document_version`), `shared_at`,
  `shared_by_member_id`. **Shares are pinned to a version (decided):** a new
  version does not reach the client until a member clicks "Atualizar no portal"
  (the client page flags shared documents whose latest version differs). Toggle on the client page's document list
  and in the "link document to client" flow. Optional "notify client by email"
  on share.
- Portal: list shared documents (name, date shared, type), view (PDF viewer) and
  download via short-lived presigned URLs generated after the scope check. Shows
  the **pinned** version (`portal_version_id`). Trashed documents disappear from
  the portal.
- Org side: client page shows portal status (not invited / invited / active /
  disabled) with invite, resend, revoke.
- `apps/portal` skeleton: login, activation, reset, document list/viewer, pt-BR,
  Shadcn/Tailwind, org name (and logo if one exists) in the header.

### Phase 2 — folders, document requests and uploads

**Folder templates (decided 2026-12-10).** Doc Era has no firms using it yet, so
there is no data on how firms organize client folders; we give them predictable
structure through configuration instead of guessing:

- **Pastas padrão do cliente**: an ordered list of folder names in the Clientes
  settings (`customer_settings.client_folder_template`). Created inside a client's
  folder when that folder is created.
- **Pastas padrão do serviço**: an ordered list per serviço template
  (`service_flows.folder_template`). Created inside a serviço's folder when that
  serviço starts for a client.
- Templates are **create-only**: they never rename, move or delete anything. A
  name that already exists as a live child folder is skipped. Templates apply
  when the client/serviço folder is created, and on an explicit "Aplicar às pastas
  existentes" (settings), which creates the missing ones in every existing client
  and serviço folder (reusing the client-folders backfill). They are not
  re-applied on every upload, so a folder a firm deleted on purpose stays deleted.
- Names: trimmed, non-empty, at most 120 characters, no `/`, unique ignoring case
  within a list, at most 20 per list.

**Portal folder browsing (decided 2026-12-10).** The client browses a *pruned*
view of their own client folder:

- Only folders that contain at least one document shared with this client (in
  the folder or below) are shown. Empty or internal folders never appear.
- Any depth, navigated like a file browser with a breadcrumb rooted at "Documentos".
  The client folder itself is the root and is never named.
- Shared documents whose folder is outside the client folder (linked from
  elsewhere), or with no client folder at all, are listed at the root.
- Search ignores folders and searches every shared document (as in phase 1).
- A folder id the client is not allowed to see returns 404, like a document.

**Document requests.**

- New table `customer_document_requests`: `organization_id`, `customer_id`,
  `title`, `description`, `due_date` (optional), `status` (`pending` |
  `submitted` | `accepted` | `cancelled`), `rejection_reason`,
  `target_folder_id` (optional; must be the client folder or below it),
  optional `customer_service_flow_id` + `customer_service_flow_step_id` +
  `service_flow_step_document_id`, `created_by_member_id`,
  `reviewed_by_member_id`, `submitted_at`, `reviewed_at`, timestamps.
- Firm creates requests manually from the client page (choosing the target folder
  among the client's folders; default: client folder root), or from a serviço
  step's missing expected document ("Solicitar ao cliente"; default target: the
  serviço's folder). The client is emailed on creation.
- Client uploads one or more files against a pending request. *My call:* files go
  **directly to S3** via short-lived presigned PUT URLs issued by the API
  (Vercel caps proxied request bodies at ~4.5 MB); the API then validates
  type/size/content on a "submit" call and deletes invalid objects. S3 CORS allows
  `PUT` from `https://*.<portal-domain>`. *My call (2026-12-10):* allowed types are
  PDF, JPG, PNG, DOC, DOCX, XLS, XLSX, CSV, TXT and XML; 50 MB per file; up to 20
  files per submission; the type is checked against the file's first bytes, not
  only the declared mime type. Documents are created in the request's target
  folder (falling back to the client folder root if the target was trashed),
  linked to the client with `visible_in_portal = true` and pinned to the uploaded
  version, and when tied to a step, attached to the step as today. Request →
  `submitted`; members with `customers.portal_share` get an in-app notification.
- Member accepts or rejects. *My call:* rejection sends the request back to
  `pending` with `rejection_reason` (client notified by email; no terminal
  `rejected` status); the rejected files get `visible_in_portal = false` but stay
  linked to the client for the firm to keep or trash. Cancelling a pending request
  hides it from the client.
- *My call:* enabling the portal requires client folders to be enabled
  (`client_folders_enabled`); the portal setting can't be turned on otherwise. If
  the client's folder is missing or trashed at upload time, it is ensured
  (recreated) with the existing client-folders logic.
- Uploads count against the org's storage. Client uploads only allowed against a
  pending request (no free-form uploads in v1).
- Schema (*my call*): every NOT NULL creator column a client upload touches
  (`documents.created_by_user_id`, `document_versions.uploaded_by_user_id`,
  `document_folders.created_by_user_id`) becomes nullable with a sibling
  `*_customer_account_id` column and a check constraint that exactly one is set.
  Department-based member visibility of these documents follows the client
  folder's departments, as for any document in that folder. `audit_logs` gets
  `customer_account_id` as actor. Member-facing screens show the uploader as the
  client's name with "(portal)".

### Phase 3 — signing in the portal

- `signature_request_signers.customer_id` (nullable FK). When a member adds a
  signer, they can pick a client; if the client has an **active** portal account,
  the signer is tied to it.
- Notification email for such signers links to the portal ("Você tem um
  documento para assinar") instead of the token link.
- Portal "Para assinar" list: pending signers tied to this `customerId`, in this
  org. Sign flow inside the session: view PDF → **biometric verification (kept,
  same as today)** → CPF confirmation must equal the client's `document` (CPF
  clients) or the account's `representative_cpf` (CNPJ clients; signature
  evidence records "<representative> em nome de <company>") → sign.
  The logged-in session replaces only the access-token + 6-digit email code
  steps. Decline with reason works too.
- New `SignatureAuthMethod.PORTAL_SESSION`; signature evidence records
  account id, IP, user agent, timestamps (as the external flow does), so the
  signature report shows how the signer authenticated.
- Signing logic shared with `ExecuteExternalSignatureUseCase` (extract the core
  after authentication into a service; both entrypoints call it).
- Clients without an active account keep using the existing external flow.
- *My call:* while the request is pending, the document is visible to the signer
  through the signer record only. When the request completes, a
  `customer_documents` link is created/updated with `visible_in_portal = true`
  pinned to the signed version (members can unshare it). Declined or cancelled
  requests disappear from the portal.

**Phase 3 decisions (2026-12-10, from the code survey):**

- *Signing core shared, and its gaps fixed for both flows.* The external flow
  today only format-checks the CPF, skips the sequential-turn check, never
  publishes `document.signed` (so in a sequential flow the next signer is not
  invited after an external signature) and ignores `token_expires_at` /
  `signature_requests.expires_at`. The extracted core enforces turn order and
  expiry and publishes `document.signed` for every entrypoint. The external CPF
  check stays format-only (an external signer has no CPF on record); the portal
  compares it with the client's CPF or the account's representative CPF.
- *Biometric verification reuses the existing web page.* The portal asks the API
  (through `/portal/*`) for a verification token bound to the signer and shows the
  QR code / link to the existing `/biometric-verification/:token` page of the web
  app (public, token-based, Doc Era branded — it is Doc Era's identity check). The
  portal polls through `/portal/*` and attaches the result to the signer. No camera
  code is duplicated in the portal in v1.
- *Signature image in the portal:* "Digitar" (typed name) and "Desenhar" (draw),
  stored like the external flow's image (owned by the signer).
- *Signed copy in the portal:* the signed PDF is a `signed_document_versions` row,
  not a document version, so `customer_documents` gets
  `portal_signed_version_id` (nullable FK). On completion each client signer's
  link is upserted with `visible_in_portal = true`, `portal_version_id` = the
  request's version and `portal_signed_version_id` = the signed version; the
  portal serves the signed file when it is set. "Atualizar no portal" clears it.
- *Picking a client as signer* stores `customer_id` on the signer whenever a
  client is picked. Emails link to the portal only if the client has an active
  account when the email is sent; otherwise the existing token link is used, and
  the client can still sign either way.

### Phase 4 — tasks

- New table `customer_tasks`: `organization_id`, `customer_id`, `title`,
  `description`, `due_at`, optional `document_id` (shown to the client; sharing
  the task shares the document), `status` (`open` | `done` | `cancelled`),
  `completed_at`, `completed_by` (client or member), `created_by_member_id`.
- Reminders by email at fixed offsets for v1 (*my call*: 3 days before, 1 day
  before, and on the day; configurability later), via the existing scheduled-jobs
  infrastructure (outbox + advisory lock), with a "sent" table to avoid
  duplicates (like `document_date_notification_sent`).
- Client marks a task as done (optional note/attachment later); firm sees status
  on the client page.

**Phase 4 decisions (2026-12-10):**

- *Due dates are calendar dates* (`due_date DATEONLY`, like document requests), not timestamps: accounting deadlines are days. "Today" is the São Paulo day everywhere in phase 4 (`APP_TIME_ZONE`), including the reminder job.
- *Repeating tasks (decided with the user):* `recurrence` = `none | monthly | quarterly | yearly`. When a repeating task is completed — or its due date passes while still open — the next one is created with the due date moved by the period (month-end clamped: 31/01 monthly → 28/02 or 29/02). Each task records the next one it created, so it happens once. Cancelling a repeating task ends the series.
- *Overdue:* an open task past its due date is "Atrasada" in both apps (computed, not stored). Reminders stop after the due-day email (no daily nagging).
- *Reminders:* fixed offsets for v1 — 3 days before, 1 day before, on the day — by email to the client (only with an active portal account), linking to the portal's Tarefas. No client reminder settings in v1. A daily job (08:00 São Paulo) sends them, deduplicated by a unique `(task, kind)` row, and rolls overdue repeating tasks forward.
- *Firm side:* tasks live on the client page ("Tarefas do cliente"), permission `customers.portal_share`; create, edit (open tasks), cancel, and mark done for the client. An attached document must be one of the client's documents; attaching shares it in the portal. The client is emailed when a task is created; members with the permission get an in-app notification when the client completes one.
- *Portal Início:* the landing page lists everything pending — overdue and upcoming tasks, document requests awaiting upload, signatures awaiting the client — plus recent documents, composed from the existing portal endpoints (no new aggregate API).

### Infra

- `apps/portal`: own Vercel project, env `PORTAL_BASE_DOMAIN`, `API_URL`
  (server-side only, used by the proxy).
- Wildcard domain `*.<portal-domain>` on Vercel requires that zone's nameservers
  on Vercel. Recommendation: a dedicated portal zone (e.g. `portal.<brand>.com.br`
  delegated to Vercel via NS records, giving `firma-a.portal.<brand>.com.br`), so
  the main domain's DNS stays where it is. hml uses its own zone/prefix.
- Local dev: `*.localhost` resolves to 127.0.0.1 in modern browsers;
  `firma-a.localhost:3001` works without DNS changes.
- Emails sent to clients use the org name as sender display name; links built
  from slug + `PORTAL_BASE_DOMAIN`.

## Testing

- API specs per use case with `createTestModuleBuilder`, real Postgres.
- Isolation specs are mandatory: client of org A cannot read/sign/upload
  anything of org B or of another client of org A (wrong slug, forged
  `X-Portal-Slug`, swapped ids in path/body), member token rejected on portal
  routes, portal token rejected on member routes, non-shared document returns
  404.
- Route sweep spec for `/portal/*` guards.
- Portal app: tsc + lint; key flows checked manually against the API.

## Left to the builder

- Exact lockout/throttle numbers, token TTLs (within the ranges above).
- Slug generation details and full reserved list.
- How the proxy is implemented (route handler vs Next rewrites), as long as
  `Set-Cookie` stays host-only and the API URL stays server-side.
- Portal UI layout and component choices (follow Doc Era visual language, pt-BR).
- Whether invite/reset tokens are a separate table or columns.
- Splitting each phase into PRs.
