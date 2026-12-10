# Portal do cliente — Phase 3 (signing in the portal) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A firm can add a client as a signer; a client with an active portal account signs inside the portal session (view → biometric check → CPF confirmation → sign) with the same evidence strength as the external flow, and the signed copy appears in their portal.

**Architecture:** First pin the external signing flow with a journey spec, then extract its post-authentication part into a shared `SignatureCoreService` that both the external flow and the new portal flow call (fixing turn-order, expiry and `document.signed` gaps for both). Signers gain an optional `customer_id`; portal routes under `/portal/signatures` authorize by session (`organizationId` + `customerId`) instead of token + email code, reuse the existing biometric verification (web page via QR/link, polled through the portal) and sign with `SignatureAuthMethod.PORTAL_SESSION`. Completion upserts the client's `customer_documents` link pinned to the signed version.

**Tech Stack:** NestJS 11, sequelize-typescript, PostgreSQL, Jest (real DB), Next.js 15 (apps/web, apps/portal), React Query, pdfjs-dist.

**Spec:** `docs/superpowers/specs/2026-12-09-client-portal-design.md` — "Phase 3 — signing in the portal" and "Phase 3 decisions (2026-12-10)"; "Anti-goals" (no weaker signing evidence); "Testing".

**Design canvas:** https://claude.ai/artifact/7Hjmvm8MBYGjCMvgw665L3 — "Assinaturas (fase 3)". The canvas shows a 6-digit e-mail code step; the spec replaces it with the logged-in session + biometric check (follow the spec).

## Status (keep current — next session starts here)

Branch: `feat/client-portal-signing` (phase 3 commits cherry-picked onto `dev` after #88 was squash-merged; the original `feat/client-portal-phase-3` is superseded). PR: https://github.com/doc-era/codebase/pull/90 → `dev`. Execution: subagent-driven.
Update this block and the task checkboxes in the same commit as each task's work.

- Done: Tasks 1-9. Spec decisions for phase 3; this plan; Task 1 (external signing journey pinned, `cce0ecd`, `cd2eb0e`); Task 2 (`1ef53af`, `4efed30`; `SignatureCoreService` in `document-signer/services/signature-core.service.ts`, shared turn helper `services/signing-order.ts`; external flow now enforces turn, request/token expiry, `isExternal`, and publishes `document.signed`).
- Task 3 done (`0126bb3`; migration `20261213100000-portal-signing.js`).
- Task 4 done (`b2fa1d2`, `dc3faa3`). Task 5 done (`f821c9d`, `6483ca9`). Task 6 done (`5b9d647`, `8e58f2b`). Task 7 done (`847ba30`, `0205cb6`). Task 8 done (`39c860b`, `9c877df`). Task 9 done (docs `documentation/portal/README.md` "Fase 3", this commit `docs(portal): phase 3 notes`).
- Done: final whole-branch review; final review fix wave (`314c44c` fix, plus the docs commit `docs(portal): phase 3 review fix wave notes`): portal signature evidence names the signing account ("Conta do portal" manifest line, `accountEmail`/`accountName` in metadata), portal email links only when the signer email is the account email (picker locks it), cancel/decline row locks, signed copy in Assinaturas follows the Documentos share, share audit rows, "sem CPF" message.
- Next: user validation: biometric with a real camera; firm cancel and decline flows (web) against portal signers; clean the seeded dev rows below.
- Leftovers: dev DB seeded rows (signature requests `a8000000-0000-4000-8000-0000000000{01,11,21,31}` and their signers/biometric rows for customer 19054f3d); biometric with a real camera not exercised.
- Blockers / open questions: none.

- Follow-ups (not blocking; from task + final reviews):
  - Tests: portal signing when the signer's email differs from the account email (allowed; evidence records the account); concurrency specs use fixed 300 ms waits; signing-code request/verify and biometric start don't check turn/expiry (refused at sign).
  - UX: the signers-list badge "Assina pelo portal" ignores the email-match rule for signers saved before the fix; "Gerando documento assinado" doesn't refresh by itself; signature tabs a11y; canvas DPI.
  - Ops: sequential requests in flight at deploy where an external signer already signed won't invite the next signer (one-off catch-up); old API tasks show a raw label for `portal_session` during rollout; reminders do per-signer queries.
  - Product: signed copy not shared when the requester left the org (warning only); a second biometric start hides an earlier one that completes.

## Global Constraints

- Everything from the phase 1/2 plans still binds: pt-BR copy, Doc Era UI, org routes with `JwtAuthGuard` + `OrganizationPermissionsGuard` + `@RequireOrgPermission`, portal routes with `@PortalRoute()` + `@UseGuards(PortalAuthGuard)` scoped by the session's `organizationId` + `customerId`, anything not visible → 404, schema only via new migrations, `schema-drift.spec.ts` green, `createTestModuleBuilder` real-DB tests, full suite `cd apps/api && NODE_OPTIONS=--max-old-space-size=4096 npx jest --maxWorkers=2`.
- Evidence must not be weaker than the external flow: biometric verification attached to the signer (COMPLETED + `isMatch`, bound to the signer, consumed once), CPF typed by the signer, IP + user agent + timestamps recorded, auth method recorded on the `signatures` row and shown on the manifest page and validation.
- Portal CPF rule: CPF client → typed CPF digits must equal `customers.document` digits; CNPJ client → must equal `customer_accounts.representative_cpf`, and evidence records `"<representative_name> em nome de <customer name>"`.
- `SignatureAuthMethod.PORTAL_SESSION = 'portal_session'`, label "Sessão do portal do cliente" (API label switch, manifest, validation, web map).
- New portal routes need `audit-routes.ts` entries (`audit-routes.spec.ts`) and the portal route sweep.
- Emails: portal link via `buildPortalUrl(slug, '/assinaturas')` only when the signer's client has an **active** account at send time; otherwise today's token link.

## Review Focus

1. **A client signing someone else's signer** (signer of another client of the same org, of another org, or an untied signer guessed by id) → 404 on every `/portal/signatures/:signerId…` route. Tests in Tasks 5 and 6.
2. **Out-of-turn or late signing** (sequential flow, not this signer's turn; request expired, cancelled or completed; signer already signed/declined) → refused with the same messages from both entrypoints. Tests in Task 2 (core) and Task 6.
3. **Biometric reuse** (a verification bound to another signer, already consumed, failed, or from the external token flow of a different signer) → not attachable; signing without an attached match → 400. Test in Task 6.
4. **CNPJ client signing** (representative CPF typed, company name recorded "em nome de") and **CPF mismatch** → correct evidence vs 400 "O CPF informado não confere com o cadastro". Test in Task 6.
5. **Sequential flow mixing external and portal signers** → after each signature the next signer is invited with the right link (portal or token). Test in Task 2 (core publishes `document.signed`) and Task 4 (link choice).

---

### Task 1: Pin the external signing flow (safety net)

**Files:**
- Create: `apps/api/src/modules/organizations/modules/document-signer/external-signing.journey.spec.ts`

**Interfaces:**
- Consumes: existing helpers `tests/helpers/signature-request.ts` (`createSignatureRequestScenario`, `createExternalSigner`), factories `signature-access-code.factory.ts`, the biometric verification model.
- Produces: a journey spec later tasks keep green.

- [x] **Step 1:** Journey (real DB, `InMemoryBus` like `events/signature-flow.journey.spec.ts`): parallel request with 2 external signers → request code → verify code → attach a COMPLETED/isMatch biometric bound to the signer → execute with CPF → second signer same → request COMPLETED and `signature-request.completed` published; `signatures.authentication_method = 'external_email_code'`, `additional_validation.cpf` stored, IP/UA stored.
- [x] **Step 2:** Pin current gaps as explicit expectations to be flipped in Task 2 (mark with `// Task 2 flips this`): sequential request with external signer order 0 → after signing, `document.signed` is NOT published; executing when it's not the signer's turn currently succeeds.
- [x] **Step 3:** Run → PASS. **Step 4: Commit** `test(signing): pin the external signing journey`.

### Task 2: `SignatureCoreService` shared by every external-style entrypoint

**Files:**
- Create: `apps/api/src/modules/organizations/modules/document-signer/services/signature-core.service.ts` (+ `.spec.ts`)
- Modify: `useCases/execute-external-signature.useCase.ts` (+ spec), `document-signer.module.ts`, `external-signing.journey.spec.ts` (flip the Task 1 gap expectations)

**Interfaces:**
- Produces:
  ```ts
  type SignAsSignerParams = {
    signer: SignatureRequestSigner;            // loaded and locked FOR UPDATE by the caller, with signatureRequest
    cpf: string;                               // 11 digits, already validated by the caller's rule
    signatureImageId?: string | null;
    authenticationMethod: SignatureAuthMethod;
    metadata: Record<string, unknown>;         // auth-specific evidence (accessCodeId…, or accountId…)
    additionalValidation: Record<string, unknown>; // must include cpf
    ipAddress?: string; userAgent?: string;
  };
  SignatureCoreService.signAsSigner(params: SignAsSignerParams, transaction: Transaction): Promise<{ signatureId: string; requestCompleted: boolean }>
  ```
  It owns, in this order: biometric requirement (`signer.biometricVerificationId` set → else 400 "Verificação biométrica obrigatória" — keep today's message), signer not SIGNED/DECLINED, request not cancelled/completed, request not expired (`expires_at` past → 400 "Esta solicitação de assinatura expirou"), sequential turn (reuse `canSignerSignNow` logic from `authenticate-and-sign.useCase.ts`, extracted to a shared helper → 400 "Ainda não é a sua vez de assinar"), signature image ownership, `Signature` create, signer → SIGNED, request lock `NO_KEY_UPDATE` + completion/IN_PROGRESS (moved verbatim from the external use case, keep the deadlock comment), publish `document.signed` (as `AuthenticateAndSignUseCase` does) and `signature-request.completed` when complete.
- `ExecuteExternalSignatureUseCase` keeps only authentication: signer by token (+ `isExternal`, `token_expires_at`), session code lock/checks, `sessionUsedAt`, CPF format; then calls the core with `EXTERNAL_EMAIL_CODE`, `metadata: {accessCodeId, verifiedAt}`, `additionalValidation: {cpf, codeType: 'email'}`.

- [x] **Step 1:** Failing core tests: each refusal above (one test per rule), happy path completion, `document.signed` published on every signature, out-of-turn sequential refused.
- [x] **Step 2:** Implement; refactor the external use case to call it; flip Task 1's gap expectations; all existing document-signer specs stay green (`authenticate-and-sign`, `execute-external-signature`, journeys, `generate-signed-document`).
- [x] **Step 3:** Run `src/modules/organizations/modules/document-signer` specs → PASS. **Step 4: Commit** `refactor(signing): shared signing core; turn, expiry and document.signed for external signers`.

### Task 3: Schema — client signers, portal auth method, signed copy link

**Files:**
- Create: `apps/api/db/migrations/20261213100000-portal-signing.js`
- Modify: `signature-request-signer.model.ts`, `signature.model.ts`, `customer-document.model.ts`, `services/email-password-signature-provider.service.ts` (label), `validate-signed-document.useCase.ts` (if it maps), `apps/web/src/types/signature.ts`, `apps/web/src/components/validation/ValidationResult.tsx` (+ specs asserting labels)

**Interfaces:**
- Produces: `signature_request_signers.customer_id` (UUID nullable, FK `customers` `SET NULL`, index); `ALTER TYPE signature_auth_method ADD VALUE IF NOT EXISTS 'portal_session'` (outside the transaction); `customer_documents.portal_signed_version_id` (UUID nullable, FK `signed_document_versions` `SET NULL`). Model attrs `customerId`, `portalSignedVersionId`; enum `SignatureAuthMethod.PORTAL_SESSION`.
- Label "Sessão do portal do cliente" everywhere auth methods are labeled (API switch, web enum + `AUTH_METHOD` map).

- [x] **Step 1:** Failing label tests (`email-password-signature-provider.service.spec.ts`, `validate-signed-document.useCase.spec.ts`). **Step 2:** Migration + models + labels; schema-drift PASS. **Step 3: Commit** `feat(signing): schema for portal signing`.

### Task 4: Firm side — pick a client as signer; links in emails

**Files:**
- Modify: `document-signer/dto/create-signature-request.dto.ts` (`SignerDto.customerId?: uuid`), `create-signature-request.useCase.ts` (+ spec), batch path if it maps signers
- Create: `document-signer/services/signer-link.ts` (+ spec)
- Modify: `events/signatureRequestCreated.consumer.ts`, `events/documentSigned.consumer.ts`, `tasks/send-signature-reminders.task.ts`, `events/signedDocumentGenerated.consumer.ts` (+ specs)
- Modify: `apps/web/src/components/documents/signatures/SignersManager.tsx` (+ hook/types)

**Interfaces:**
- Produces: `resolveSignerLink(signer: SignatureRequestSigner, kind: 'sign' | 'download', transaction?): Promise<string>` → `buildPortalUrl(slug, kind === 'sign' ? '/assinaturas' : '/documentos')` when `signer.customerId` has an **active** `customer_accounts` row in the request's org and `portalEnabled`; else today's `${FRONTEND_URL}/sign/${accessToken}` / `/download/${accessToken}`.
- `SignerDto.customerId`: must be an active customer of the org (else 400 "Cliente inválido"); signer stored with `isExternal: true`, `customerId`, name/email from the DTO (the web prefills them from the client: email = account email if active, else customer email).

- [x] **Step 1:** Failing tests: create with `customerId` of another org → 400; stored on the signer; invitation/reminder/next-in-sequence/signed-ready emails use the portal link for an active account and the token link otherwise (including a sequential external→portal→external chain, Review Focus #5).
- [x] **Step 2:** Implement API. **Step 3:** Web: in `SignersManager`, a "Cliente" option (search the org's clients) that adds an external signer prefilled with the client's name/email and `customerId`, with a badge "Assina pelo portal" when the client has an active account. **Step 4:** Run specs + `pnpm --filter web exec tsc --noEmit` + lint. **Step 5: Commit** `feat(signing): clients as signers, portal links in signing emails`.

### Task 5: Portal API — list, view and decline

**Files:**
- Create: `apps/api/src/modules/portal/signatures/{portal-signatures.controller.ts, list-portal-signatures.useCase.ts, get-portal-signature.useCase.ts, decline-portal-signature.useCase.ts, portal-signer-access.ts}` (+ specs)
- Modify: `apps/api/src/modules/portal/portal.module.ts`, `src/modules/audit/audit-routes.ts`, portal route sweep spec

**Interfaces:**
- Produces: `findPortalSignerOrFail(session: PortalSession, signerId: string, transaction?, lock?): Promise<SignatureRequestSigner>` — signer with `customerId = session.customerId`, request `organizationId = session.organizationId`; else 404 "Assinatura não encontrada".
- Routes: `GET /portal/signatures` → `{ items: Array<{ signerId, requestId, documentName, requestedBy: string, message, status: 'pending'|'signed', createdAt, expiresAt, signedAt, canSignNow: boolean }> }` (pending first; excludes declined signers and cancelled/expired requests); `GET /portal/signatures/:signerId` → item + `flowType`, `biometricVerified: boolean`; `GET /portal/signatures/:signerId/file` → `{ url, expiresIn }` (presigned original version; signed version once completed); `POST /portal/signatures/:signerId/decline` body `{ reason: 1–500 }` → reuses `DeclineSignatureUseCase`.

- [x] **Step 1:** Failing tests incl. Review Focus #1 (other client's / other org's / untied signer → 404), filters, decline twice → 409/400 as the existing use case does.
- [x] **Step 2:** Implement. **Step 3:** Run portal specs + sweep + audit-routes → PASS. **Step 4: Commit** `feat(portal): list, view and decline signatures`.

### Task 6: Portal API — biometric, signature image, sign

**Files:**
- Create: `apps/api/src/modules/portal/signatures/{start-portal-biometric.useCase.ts, check-portal-biometric.useCase.ts, create-portal-signature-image.useCase.ts, sign-portal-signature.useCase.ts}` (+ specs)
- Modify: `apps/api/src/modules/biometric-verification/useCases/generate-verification-token.useCase.ts` (new subject variant `{ signerId: string }` for an already-authorized signer, same 24 h expiry and binding), `UpdateSignerBiometricVerificationUseCase` (extract the attach logic into a method callable with a signer instead of a token), controller, module, audit routes, sweep

**Interfaces:**
- Routes: `POST /portal/signatures/:signerId/biometric` → `{ token, url }` where `url = ${FRONTEND_URL}/biometric-verification/${token}`; `GET /portal/signatures/:signerId/biometric` → `{ status: 'none'|'pending'|'completed'|'failed'|'expired', attached: boolean }` — when the latest verification bound to this signer is COMPLETED + `isMatch` and unconsumed, attach it (consume) in the same call; `POST /portal/signatures/:signerId/signature-image` multipart `imageFile` (same validation as the external controller) → `{ id }`; `POST /portal/signatures/:signerId/sign` body `{ cpf: string; signatureImageId?: string }` → `{ status: 'signed', requestCompleted: boolean }`.
- Sign: lock the signer (`findPortalSignerOrFail(..., lock)`), CPF digits rule from Global Constraints (else 400 "O CPF informado não confere com o cadastro"), then `SignatureCoreService.signAsSigner` with `PORTAL_SESSION`, `metadata: { accountId, customerId }`, `additionalValidation: { cpf, onBehalfOf?: '<customer name>', representativeName? }`, request IP/UA. Throttle sign + biometric start per portal session (same tracker as phase 2's upload-url, 10/min).
- Manifest: `pdf-signature-renderer.service.ts` prints "<representative> em nome de <company>" when `additionalValidation.onBehalfOf` is present.

- [x] **Step 1:** Failing tests: Review Focus #2–#4 (out of turn, expired, already signed; biometric of another signer / consumed / failed not attachable; sign without biometric → 400; CPF client match/mismatch; CNPJ representative match + "em nome de" evidence), happy path records `portal_session`, IP/UA, and completes the request; renderer prints "em nome de".
- [x] **Step 2:** Implement. **Step 3:** Run document-signer + biometric + portal specs + sweeps + audit-routes → PASS. **Step 4: Commit** `feat(portal): sign with the portal session`.

### Task 7: Signed copy in the client's portal

**Files:**
- Create: `apps/api/src/modules/organizations/modules/customers/events/signed-document-portal-share.listener.ts` (+ spec) — or extend `signedDocumentGenerated.consumer.ts`; pick the one that keeps the customers module owning `customer_documents`
- Modify: `apps/api/src/modules/portal/documents/portal-shared-documents.ts`, `get-portal-document-file.useCase.ts`, list/detail use cases (expose `signed: boolean`), `useCases/portal/update-portal-version.useCase.ts` (clears `portalSignedVersionId`) (+ specs)

**Interfaces:**
- On `signed-document.generated`: for each SIGNED signer of the request with `customerId`, upsert `customer_documents (customer_id, document_id)` with `visible_in_portal = true`, `portal_version_id = request.document_version_id`, `portal_signed_version_id = signedVersion.id`, `shared_at = now`, `shared_by_member_id` = the requesting user's member in the org, `linked_by_member_id` likewise for new rows. Idempotent.
- Portal file endpoint serves the signed version's storage file when `portalSignedVersionId` is set; list/detail items gain `signed: boolean`.

- [x] **Step 1:** Failing tests: completion shares the signed copy with each client signer only (not other clients, not untied signers); idempotent on redelivery; portal file URL points to the signed file; "Atualizar no portal" clears it; a declined/cancelled request shares nothing.
- [x] **Step 2:** Implement. **Step 3:** Run → PASS. **Step 4: Commit** `feat(portal): signed copies shared with client signers`.

### Task 8: Portal UI — Assinaturas

**Files:**
- Create: `apps/portal/src/app/(app)/assinaturas/page.tsx`, `apps/portal/src/app/(app)/assinaturas/[signerId]/page.tsx`, `apps/portal/src/hooks/use-portal-signatures.ts`, `apps/portal/src/components/signature-pad.tsx` (typed + drawn signature to PNG via `<canvas>`), `apps/portal/src/components/biometric-step.tsx`
- Modify: `apps/portal/src/components/portal-header.tsx` (nav "Assinaturas" + pending count), Documentos list/viewer (badge "Assinado" when `signed`)

**Interfaces:**
- Consumes: Tasks 5–7 routes.

- [x] **Step 1:** List page per the canvas: "Aguardando você" (pending, with "Assinar"; "Aguardando outros signatários" when `canSignNow` is false) and "Assinados" (with "Baixar assinado" when available); empty state "Nenhuma assinatura pendente.".
- [x] **Step 2:** Sign page: PDF (reuse `PdfViewer`), steps panel — 1 "Verificação de identidade" (button opens `url` in a new tab on desktop with QR code text "Escaneie com o celular" and the link; on phones a same-tab link; polls `GET …/biometric` every 3 s while visible until `attached`), 2 "Sua assinatura" (`SignaturePad`: tabs "Digitar" / "Desenhar"), 3 "Confirme seu CPF" (masked input; for CNPJ clients the label says "CPF do representante legal"), consent checkbox "Li o documento e concordo em assiná-lo eletronicamente." and primary "Assinar documento"; "Recusar" opens a dialog (reason required). Server messages shown verbatim.
- [x] **Step 3: Verify** tsc + lint; headless at 1280/390 on the local stack (rebuild the API image + migrations first): list, sign with a seeded COMPLETED biometric (or a real one if feasible), see "Assinados", signed copy in Documentos with "Assinado".
- [x] **Step 4: Commit** `feat(portal): Assinaturas`.

### Task 9: Docs and wrap-up

**Files:**
- Modify: `documentation/portal/README.md` ("Fase 3": signing flow, evidence, biometric via web page, CPF rules, emails), this plan's Status block; design canvas note if the canvas is updated later (not required).

- [x] **Step 1:** Docs. **Step 2:** Full API suite + api/web/portal tsc + lint green. **Step 3: Commit** `docs(portal): phase 3 notes`; then final whole-branch review per the execution skill.
