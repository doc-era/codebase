import { AuditAction as A } from '../../database/enums/audit-action.enum';
import { AuditResourceType as R } from '../../database/enums/audit-resource-type.enum';
import type { AuditSeverity } from '../../database/models/audit-log.model';

/**
 * What the audit interceptor records for each HTTP route.
 *
 * Every route that changes something MUST be listed here, either with an
 * entry or with `skip(reason)`. audit-routes.spec.ts fails when a controller
 * adds a POST/PUT/PATCH/DELETE route that is missing, so nothing goes
 * unrecorded by accident. GET routes are listed only when reading them is
 * itself worth recording (opening a signing link, searching, reading the log).
 *
 * Keys are "METHOD /path" exactly as declared in the controllers (without the
 * global route prefix).
 */

export type AuditRouteContext = {
  params: Record<string, string>;
  query: Record<string, unknown>;
  body: any;
  result: any;
  user: any;
};

type Pick<T> = (c: AuditRouteContext) => T | null | undefined;

/** Where the organization of an entry comes from. */
export type OrgSource =
  | 'param' // :orgId in the path (default when present)
  | 'none' // account-level or back-office event
  | 'body' // body.organizationId
  | 'signerToken' // :token is a signer access token
  | 'downloadSession' // :token is a download session code
  | 'signatureRequest' // :requestId
  | 'result'; // result.file.organizationId (file links)

/** Who acted, when it is not the signed-in user. */
export type ActorKind = 'user' | 'admin' | 'external' | 'anonymous' | 'system';

export type AuditRoute = {
  /** What happened; a function when it depends on the request. */
  action: A | ((c: AuditRouteContext) => A);
  /** Record only when this returns true (default: always). */
  when?: (c: AuditRouteContext) => boolean;
  resource: R;
  /** Route param holding the item id, or a function. Default: last path param, then result.id. */
  id?: string | Pick<string>;
  /** Human name of the item (kept so the log stays readable after deletion). */
  name?: Pick<string>;
  /** Extra facts. Default: the request body, with secrets removed. */
  details?: Pick<Record<string, unknown>>;
  severity?: AuditSeverity;
  org?: OrgSource;
  actor?: ActorKind;
  /** User id when there is no session yet (sign-in, sign-up). */
  userId?: Pick<string>;
  /** Record failures with these statuses too, as this action (e.g. wrong password). */
  failure?: { statuses: number[]; action: A; severity?: AuditSeverity };
};

export type AuditRouteEntry = AuditRoute | { skip: string };

const skip = (reason: string) => ({ skip: reason });
const nameFromResult: Pick<string> = (c) =>
  c.result?.name ?? c.result?.title ?? c.body?.name ?? c.body?.title;
const emailFromBody: Pick<string> = (c) => c.body?.email;
const denied = {
  statuses: [401, 403],
  action: A.ACCESS_DENIED,
  severity: 'warning' as const,
};
const wrongCode = {
  statuses: [400, 401, 403],
  action: A.VERIFY_CODE,
  severity: 'warning' as const,
};

export const AUDIT_ROUTES: Record<string, AuditRouteEntry> = {
  // ─── Client portal (customer-facing auth, no organization member) ──
  'POST /portal/auth/activate': skip(
    'Customer-facing, no member or user: no audit actor',
  ),
  'POST /portal/auth/login': skip(
    'Customer-facing, no member or user: no audit actor',
  ),
  'POST /portal/auth/logout': skip(
    'Customer-facing, no member or user: no audit actor',
  ),
  'POST /portal/auth/forgot-password': skip(
    'Customer-facing, no member or user: no audit actor',
  ),
  'POST /portal/auth/reset-password': skip(
    'Customer-facing, no member or user: no audit actor',
  ),
  'PATCH /portal/auth/me/language': skip(
    'Customer-facing, no member or user: no audit actor',
  ),
  'POST /portal/requests/:requestId/upload-url': skip(
    'Only signs an upload URL; nothing is stored until the submit',
  ),
  'POST /portal/requests/:requestId/submit': skip(
    'SubmitPortalRequestUseCase logs it with the portal account (customerAccountId)',
  ),
  'POST /portal/tasks/:taskId/complete': skip(
    'CompletePortalTaskUseCase logs it with the portal account (customerAccountId)',
  ),
  'POST /portal/signatures/:signerId/decline': skip(
    'DeclinePortalSignatureUseCase logs it with the portal account (customerAccountId)',
  ),
  'POST /portal/signatures/:signerId/biometric': skip(
    'StartPortalBiometricUseCase logs it with the portal account (customerAccountId)',
  ),
  'POST /portal/signatures/:signerId/signature-image': skip(
    'CreatePortalSignatureImageUseCase logs it with the portal account (customerAccountId)',
  ),
  'POST /portal/signatures/:signerId/sign': skip(
    'SignPortalSignatureUseCase logs it with the portal account (customerAccountId)',
  ),

  // ─── Customers ──────────────────────────────────────────────────
  'POST /organizations/:orgId/customers': skip(
    'The use case records it, with before and after values',
  ),
  'PUT /organizations/:orgId/customers/:customerId': skip(
    'The use case records it, with before and after values',
  ),
  'DELETE /organizations/:orgId/customers/:customerId': skip(
    'The use case records it, with before and after values',
  ),
  'POST /organizations/:orgId/customers/:customerId/documents': skip(
    'The use case records it, with before and after values',
  ),
  'DELETE /organizations/:orgId/customers/:customerId/documents/:documentId':
    skip('The use case records it, with before and after values'),
  'POST /organizations/:orgId/customers/fields': skip(
    'The use case records it, with before and after values',
  ),
  'PATCH /organizations/:orgId/customers/fields/:fieldId': skip(
    'The use case records it, with before and after values',
  ),
  'DELETE /organizations/:orgId/customers/fields/:fieldId': skip(
    'The use case records it, with before and after values',
  ),
  'PUT /organizations/:orgId/customers/fields/reorder': {
    action: A.EDIT,
    resource: R.CUSTOMER_FIELD,
  },
  // Creates the document here; CreateCustomerDocumentLinkUseCase records the
  // client link (LINK/CUSTOMER) when the member may link.
  'POST /organizations/:orgId/customers/:customerId/documents/upload': {
    action: A.CREATE,
    resource: R.DOCUMENT,
    id: (c) => c.result?.id,
    name: nameFromResult,
  },

  // ─── Customer settings (client folders) ─────────────────────────
  'PUT /organizations/:orgId/customer-settings': skip(
    'The use case records it (EDIT on the customer settings)',
  ),
  // The use case only publishes the backfill event; record who asked for it.
  'POST /organizations/:orgId/customer-settings/rebuild-folders': {
    action: A.EDIT,
    resource: R.CUSTOMER,
    id: 'orgId',
    details: () => ({ rebuildClientFolders: true }),
  },
  'POST /organizations/:orgId/customer-settings/apply-folder-templates': {
    action: A.EDIT,
    resource: R.CUSTOMER,
    id: 'orgId',
    details: () => ({ applyFolderTemplates: true }),
  },

  // ─── Client portal access ───────────────────────────────────────
  // The use cases record these (INVITE / REMOVE on the customer, with the
  // email only; the representative CPF is never logged).
  'POST /organizations/:orgId/customers/:customerId/portal-access': skip(
    'The use case records it (INVITE on the customer)',
  ),
  'POST /organizations/:orgId/customers/:customerId/portal-access/resend': skip(
    'The use case records it (INVITE on the customer)',
  ),
  'DELETE /organizations/:orgId/customers/:customerId/portal-access': skip(
    'The use case records it (REMOVE on the customer)',
  ),

  // ─── Client portal document sharing ─────────────────────────────
  // The use cases record these (SHARE / REMOVE / EDIT on the customer).
  'PUT /organizations/:orgId/customers/:customerId/documents/:documentId/portal':
    skip('The use case records it (SHARE on the customer)'),
  'DELETE /organizations/:orgId/customers/:customerId/documents/:documentId/portal':
    skip('The use case records it (REMOVE on the customer)'),
  'POST /organizations/:orgId/customers/:customerId/documents/:documentId/portal/update-version':
    skip('The use case records it (EDIT on the customer)'),

  // ─── Client portal document requests ────────────────────────────
  // The use cases record these (CREATE / CANCEL / ACCEPT / REJECT on the customer).
  'POST /organizations/:orgId/customers/:customerId/document-requests': skip(
    'The use case records it (CREATE on the customer)',
  ),
  'POST /organizations/:orgId/customers/:customerId/document-requests/:requestId/cancel':
    skip('The use case records it (CANCEL on the customer)'),
  'POST /organizations/:orgId/customers/:customerId/document-requests/:requestId/accept':
    skip('The use case records it (ACCEPT on the customer)'),
  'POST /organizations/:orgId/customers/:customerId/document-requests/:requestId/reject':
    skip('The use case records it (REJECT on the customer)'),

  // ─── Client portal tasks ────────────────────────────────────────
  // The use cases record these (CREATE / EDIT / CANCEL on the customer).
  'POST /organizations/:orgId/customers/:customerId/tasks': skip(
    'The use case records it (CREATE on the customer)',
  ),
  'PATCH /organizations/:orgId/customers/:customerId/tasks/:taskId': skip(
    'The use case records it (EDIT on the customer)',
  ),
  'POST /organizations/:orgId/customers/:customerId/tasks/:taskId/cancel': skip(
    'The use case records it (CANCEL on the customer)',
  ),
  'POST /organizations/:orgId/customers/:customerId/tasks/:taskId/complete':
    skip('The use case records it (EDIT on the customer)'),

  // ─── Service flow templates ─────────────────────────────────────
  'POST /organizations/:orgId/customers/service-flows': {
    action: A.CREATE,
    resource: R.SERVICE_FLOW,
    name: nameFromResult,
  },
  'PUT /organizations/:orgId/customers/service-flows/:serviceFlowId': {
    action: A.EDIT,
    resource: R.SERVICE_FLOW,
    name: nameFromResult,
  },
  'DELETE /organizations/:orgId/customers/service-flows/:serviceFlowId': {
    action: A.DELETE,
    resource: R.SERVICE_FLOW,
  },
  'POST /organizations/:orgId/customers/service-flows/:serviceFlowId/steps': {
    action: A.CREATE,
    resource: R.SERVICE_FLOW,
    name: nameFromResult,
  },
  'PUT /organizations/:orgId/customers/service-flows/:serviceFlowId/steps/reorder':
    { action: A.EDIT, resource: R.SERVICE_FLOW, id: 'serviceFlowId' },
  'PUT /organizations/:orgId/customers/service-flows/:serviceFlowId/steps/:stepId':
    { action: A.EDIT, resource: R.SERVICE_FLOW, name: nameFromResult },
  'DELETE /organizations/:orgId/customers/service-flows/:serviceFlowId/steps/:stepId':
    { action: A.DELETE, resource: R.SERVICE_FLOW },
  'POST /organizations/:orgId/customers/service-flows/:serviceFlowId/steps/:stepId/documents':
    { action: A.CREATE, resource: R.SERVICE_FLOW, name: nameFromResult },
  'PUT /organizations/:orgId/customers/service-flows/:serviceFlowId/steps/:stepId/documents/:documentId':
    { action: A.EDIT, resource: R.SERVICE_FLOW, name: nameFromResult },
  'DELETE /organizations/:orgId/customers/service-flows/:serviceFlowId/steps/:stepId/documents/:documentId':
    { action: A.DELETE, resource: R.SERVICE_FLOW },
  'POST /organizations/:orgId/customers/service-flows/:serviceFlowId/steps/:stepId/dependencies':
    { action: A.CREATE, resource: R.SERVICE_FLOW },
  'DELETE /organizations/:orgId/customers/service-flows/:serviceFlowId/steps/:stepId/dependencies/:dependencyId':
    { action: A.DELETE, resource: R.SERVICE_FLOW },

  // ─── A customer's services ──────────────────────────────────────
  'POST /organizations/:orgId/customers/:customerId/service-flows': {
    action: A.CREATE,
    resource: R.CUSTOMER_SERVICE,
    name: nameFromResult,
  },
  'POST /organizations/:orgId/customers/:customerId/service-flows/:customerServiceFlowId/advance':
    {
      action: A.EDIT,
      resource: R.CUSTOMER_SERVICE,
      id: 'customerServiceFlowId',
    },
  'POST /organizations/:orgId/customers/:customerId/service-flows/:customerServiceFlowId/steps/:stepId/documents':
    { action: A.UPLOAD, resource: R.CUSTOMER_SERVICE },
  'POST /organizations/:orgId/customers/:customerId/service-flows/:customerServiceFlowId/financial-entries':
    { action: A.CREATE, resource: R.CUSTOMER_SERVICE },
  'PATCH /organizations/:orgId/customers/:customerId/service-flows/:customerServiceFlowId/financial-entries/:entryId':
    { action: A.EDIT, resource: R.CUSTOMER_SERVICE },
  'DELETE /organizations/:orgId/customers/:customerId/service-flows/:customerServiceFlowId/financial-entries/:entryId':
    { action: A.DELETE, resource: R.CUSTOMER_SERVICE },

  // ─── Organization ───────────────────────────────────────────────
  'PATCH /organizations/:orgId': {
    action: A.EDIT,
    resource: R.ORGANIZATION,
    id: 'orgId',
    name: nameFromResult,
  },
  'PUT /organizations/:orgId/slug': {
    action: A.EDIT,
    resource: R.ORGANIZATION,
    id: 'orgId',
    name: (c) => c.result?.slug ?? c.body?.slug,
  },

  // ─── Documents ──────────────────────────────────────────────────
  'POST /organizations/:orgId/documents': {
    action: A.CREATE,
    resource: R.DOCUMENT,
    id: (c) => c.result?.id,
    name: nameFromResult,
  },
  'PATCH /organizations/:orgId/documents/:documentId': {
    action: A.EDIT,
    resource: R.DOCUMENT,
    name: nameFromResult,
  },
  'PATCH /organizations/:orgId/documents/:documentId/move': {
    action: A.MOVE,
    resource: R.DOCUMENT,
    name: nameFromResult,
  },
  'DELETE /organizations/:orgId/documents/:documentId': {
    action: A.DELETE,
    resource: R.DOCUMENT,
  },
  'PUT /organizations/:orgId/documents/:documentId/types': {
    action: A.ASSIGN,
    resource: R.DOCUMENT_TYPE,
    id: 'documentId',
  },
  'POST /organizations/:orgId/documents/:documentId/versions': {
    action: A.UPLOAD,
    resource: R.DOCUMENT_VERSION,
    id: (c) => c.result?.id,
    details: (c) => ({
      documentId: c.params.documentId,
      versionNumber: c.result?.versionNumber,
    }),
  },
  'DELETE /organizations/:orgId/documents/:documentId/versions/:versionId': {
    action: A.DELETE,
    resource: R.DOCUMENT_VERSION,
    details: (c) => ({ documentId: c.params.documentId }),
  },
  'GET /organizations/:orgId/documents/search': {
    action: A.SEARCH,
    resource: R.DOCUMENT,
    id: () => null,
    details: (c) => ({ query: c.query }),
  },
  // Opening or downloading any document file goes through here; the web app
  // sends ?purpose=download for downloads. Signature images are not logged.
  'GET /storage/signed-url/:storageFileId': {
    action: (c) => (c.query.purpose === 'download' ? A.DOWNLOAD : A.VIEW),
    when: (c) => c.result?.file?.kind === 'document',
    resource: R.DOCUMENT,
    org: 'result',
    id: (c) => c.result?.file?.documentId,
    name: (c) => c.result?.file?.documentName,
    details: (c) => ({
      file: c.result?.file?.source,
      versionNumber: c.result?.file?.versionNumber,
      storageFileId: c.params.storageFileId,
    }),
    // A refused link is someone reaching for a file that is not theirs.
    failure: {
      statuses: [403, 404],
      action: A.ACCESS_DENIED,
      severity: 'warning',
    },
  },
  'POST /storage/:orgId/upload': {
    action: A.UPLOAD,
    resource: R.FILE,
    id: (c) => c.result?.id,
    name: (c) => c.result?.originalFilename ?? c.result?.originalName,
  },

  // ─── Folders ────────────────────────────────────────────────────
  'POST /organizations/:orgId/folders': {
    action: A.CREATE,
    resource: R.FOLDER,
    id: (c) => c.result?.id,
    name: nameFromResult,
  },
  'PATCH /organizations/:orgId/folders/:folderId': {
    action: A.EDIT,
    resource: R.FOLDER,
    name: nameFromResult,
  },
  'PATCH /organizations/:orgId/folders/:folderId/move': {
    action: A.MOVE,
    resource: R.FOLDER,
    name: nameFromResult,
  },
  'DELETE /organizations/:orgId/folders/:folderId': {
    action: A.DELETE,
    resource: R.FOLDER,
  },

  // ─── Trash ──────────────────────────────────────────────────────
  'POST /organizations/:orgId/trash/:itemType/:itemId/restore': {
    action: A.RESTORE,
    resource: R.TRASH,
    id: 'itemId',
    details: (c) => ({ itemType: c.params.itemType }),
  },
  'DELETE /organizations/:orgId/trash/:itemType/:itemId': {
    action: A.PERMANENT_DELETE,
    resource: R.TRASH,
    id: 'itemId',
    details: (c) => ({ itemType: c.params.itemType }),
  },
  'DELETE /organizations/:orgId/trash': {
    action: A.PERMANENT_DELETE,
    resource: R.TRASH,
    id: () => null,
    details: () => ({ scope: 'all' }),
  },

  // ─── Comments ───────────────────────────────────────────────────
  'POST /organizations/:orgId/documents/:documentId/comments': {
    action: A.COMMENT,
    resource: R.DOCUMENT,
    id: 'documentId',
    details: (c) => ({
      commentId: c.result?.id,
      parentId: c.body?.parentId,
      content: c.body?.content,
    }),
  },
  'PUT /organizations/:orgId/comments/:commentId': {
    action: A.EDIT,
    resource: R.COMMENT,
  },
  'POST /organizations/:orgId/comments/:commentId/resolve': {
    action: A.RESOLVE,
    resource: R.COMMENT,
  },
  'DELETE /organizations/:orgId/comments/:commentId': {
    action: A.DELETE,
    resource: R.COMMENT,
  },

  // ─── Dates and reminders ────────────────────────────────────────
  'POST /organizations/:orgId/documents/:docId/dates': {
    action: A.CREATE,
    resource: R.DOCUMENT_DATE,
    id: (c) => c.result?.id,
    name: (c) => c.body?.label,
    details: (c) => ({ documentId: c.params.docId, ...c.body }),
  },
  'PATCH /organizations/:orgId/documents/:docId/dates/:dateId': {
    action: A.EDIT,
    resource: R.DOCUMENT_DATE,
    name: (c) => c.result?.label,
  },
  'PATCH /organizations/:orgId/documents/:docId/dates/:dateId/resolve': {
    action: A.RESOLVE,
    resource: R.DOCUMENT_DATE,
    name: (c) => c.result?.label,
  },
  'DELETE /organizations/:orgId/documents/:docId/dates/:dateId': {
    action: A.DELETE,
    resource: R.DOCUMENT_DATE,
  },
  'POST /organizations/:orgId/documents/:docId/dates/:dateId/notifications': {
    action: A.CREATE,
    resource: R.DATE_NOTIFICATION,
    id: (c) => c.result?.id,
  },
  'PATCH /organizations/:orgId/documents/:docId/dates/:dateId/notifications/:notificationId':
    { action: A.EDIT, resource: R.DATE_NOTIFICATION },
  'DELETE /organizations/:orgId/documents/:docId/dates/:dateId/notifications/:notificationId':
    { action: A.DELETE, resource: R.DATE_NOTIFICATION },
  'PATCH /organizations/:orgId/suggested-dates/:id/accept': {
    action: A.ACCEPT,
    resource: R.SUGGESTED_DATE,
  },
  'PATCH /organizations/:orgId/suggested-dates/:id/reject': {
    action: A.REJECT,
    resource: R.SUGGESTED_DATE,
  },

  // ─── Document types ─────────────────────────────────────────────
  'POST /organizations/:orgId/document-types': {
    action: A.CREATE,
    resource: R.DOCUMENT_TYPE,
    id: (c) => c.result?.id,
    name: nameFromResult,
  },
  'PATCH /organizations/:orgId/document-types/:id': {
    action: A.EDIT,
    resource: R.DOCUMENT_TYPE,
    name: nameFromResult,
  },
  'DELETE /organizations/:orgId/document-types/:id': {
    action: A.DELETE,
    resource: R.DOCUMENT_TYPE,
  },

  // ─── Departments ────────────────────────────────────────────────
  'POST /organizations/:orgId/departments': {
    action: A.CREATE,
    resource: R.DEPARTMENT,
    id: (c) => c.result?.id,
    name: nameFromResult,
  },
  'PATCH /organizations/:orgId/departments/:id': {
    action: A.EDIT,
    resource: R.DEPARTMENT,
    name: nameFromResult,
  },
  'DELETE /organizations/:orgId/departments/:id': {
    action: A.DELETE,
    resource: R.DEPARTMENT,
  },
  'PUT /organizations/:orgId/departments/members/:memberId': {
    action: A.UPDATE_PERMISSIONS,
    resource: R.MEMBER,
    details: (c) => ({ departmentIds: c.body?.departmentIds ?? c.body }),
  },

  // ─── Members, invitations, permissions ──────────────────────────
  'POST /organizations/:orgId/invitations': {
    action: A.INVITE,
    resource: R.INVITATION,
    id: (c) => c.result?.id,
    name: emailFromBody,
  },
  'DELETE /organizations/:orgId/invitations/:id': {
    action: A.CANCEL,
    resource: R.INVITATION,
  },
  'POST /organizations/invitations/:token/accept': {
    action: A.JOIN,
    resource: R.MEMBER,
    org: 'none',
    id: (c) => c.result?.member?.id ?? c.result?.memberId ?? null,
    details: (c) => ({
      organizationId: c.result?.organizationId ?? c.result?.organization?.id,
    }),
  },
  'PATCH /organizations/:orgId/members/:memberId/permission-sets': {
    action: A.UPDATE_PERMISSIONS,
    resource: R.MEMBER,
    severity: 'critical',
    details: (c) => ({ permissionSetIds: c.body?.permissionSetIds ?? c.body }),
  },
  'PATCH /organizations/:orgId/members/:memberId/biometric-verification': {
    action: A.VERIFY_IDENTITY,
    resource: R.MEMBER,
    details: (c) => ({
      biometricVerificationId: c.body?.biometricVerificationId,
    }),
  },
  'POST /organizations/:orgId/permission-sets': {
    action: A.CREATE,
    resource: R.PERMISSION_SET,
    id: (c) => c.result?.id,
    name: nameFromResult,
  },
  'PATCH /organizations/:orgId/permission-sets/:id': {
    action: A.EDIT,
    resource: R.PERMISSION_SET,
    name: nameFromResult,
    severity: 'critical',
  },
  'DELETE /organizations/:orgId/permission-sets/:id': {
    action: A.DELETE,
    resource: R.PERMISSION_SET,
    severity: 'critical',
  },

  // ─── Approval flows ─────────────────────────────────────────────
  'POST /organizations/:orgId/roles': {
    action: A.CREATE,
    resource: R.ROLE,
    id: (c) => c.result?.id,
    name: nameFromResult,
  },
  'PUT /organizations/:orgId/roles/:roleId': {
    action: A.EDIT,
    resource: R.ROLE,
    name: nameFromResult,
  },
  'DELETE /organizations/:orgId/roles/:roleId': {
    action: A.DELETE,
    resource: R.ROLE,
  },
  'POST /organizations/:orgId/members/:memberId/roles': {
    action: A.ASSIGN,
    resource: R.ROLE,
    id: (c) => c.body?.roleId,
    details: (c) => ({ memberId: c.params.memberId }),
  },
  'DELETE /organizations/:orgId/members/:memberId/roles/:roleId': {
    action: A.UNASSIGN,
    resource: R.ROLE,
    details: (c) => ({ memberId: c.params.memberId }),
  },
  'POST /organizations/:orgId/approval-policies': {
    action: A.CREATE,
    resource: R.POLICY,
    id: (c) => c.result?.id,
    name: nameFromResult,
  },
  'PUT /organizations/:orgId/approval-policies/:policyId': {
    action: A.EDIT,
    resource: R.POLICY,
    name: nameFromResult,
  },
  'PUT /organizations/:orgId/approval-policies/:policyId/steps': {
    action: A.EDIT,
    resource: R.POLICY,
    details: (c) => ({ steps: c.body?.steps ?? c.body }),
  },
  'DELETE /organizations/:orgId/approval-policies/:policyId': {
    action: A.DELETE,
    resource: R.POLICY,
  },
  'POST /organizations/:orgId/approval-policies/:policyId/validate': skip(
    'Checks a draft policy; changes nothing.',
  ),
  // Workflows are created here or automatically on upload; the
  // approval.workflow.created listener records both, so not twice here.
  'POST /organizations/:orgId/documents/:docId/approval-workflows': skip(
    'Recorded by ApprovalWorkflowCreatedAuditListener.',
  ),
  'POST /organizations/:orgId/approval-workflows/:workflowId/cancel': {
    action: A.CANCEL,
    resource: R.APPROVAL,
  },
  'POST /organizations/:orgId/approval-workflows/:workflowId/steps/:stepId/approve':
    {
      action: A.APPROVE,
      resource: R.APPROVAL,
      id: 'workflowId',
      details: (c) => ({ stepId: c.params.stepId, comment: c.body?.comment }),
    },
  'POST /organizations/:orgId/approval-workflows/:workflowId/steps/:stepId/reject':
    {
      action: A.REJECT,
      resource: R.APPROVAL,
      id: 'workflowId',
      details: (c) => ({
        stepId: c.params.stepId,
        comment: c.body?.comment ?? c.body?.reason,
      }),
    },

  // ─── Signatures (inside the app) ────────────────────────────────
  'POST /organizations/:orgId/signature-requests': {
    action: A.CREATE,
    resource: R.SIGNATURE_REQUEST,
    id: (c) => c.result?.id,
    details: (c) => ({
      documentId: c.body?.documentId,
      documentVersionId: c.body?.documentVersionId,
      flowType: c.body?.flowType,
      signers: (c.body?.signers ?? []).map((s: any) => ({
        name: s.name,
        email: s.email,
        isExternal: s.isExternal,
      })),
    }),
  },
  'POST /organizations/:orgId/signature-batches': {
    action: A.CREATE,
    resource: R.SIGNATURE_BATCH,
    id: (c) => c.result?.id ?? c.result?.batchId,
  },
  'POST /organizations/:orgId/signature-requests/:requestId/cancel': {
    action: A.CANCEL,
    resource: R.SIGNATURE_REQUEST,
  },
  'POST /organizations/:orgId/signature-requests/:requestId/signers/:signerId/sign':
    {
      action: A.SIGN,
      resource: R.SIGNATURE_REQUEST,
      id: 'requestId',
      severity: 'warning',
      details: (c) => ({
        signerId: c.params.signerId,
        authMethod: c.body?.authMethod ?? c.body?.authenticationMethod,
      }),
      failure: denied,
    },
  'POST /organizations/:orgId/members/:memberId/signature-images': {
    action: A.CREATE,
    resource: R.SIGNATURE_IMAGE,
    id: (c) => c.result?.id,
    details: (c) => ({ memberId: c.params.memberId, type: c.body?.type }),
  },
  'PATCH /organizations/:orgId/members/:memberId/signature-images/:id/set-active':
    { action: A.SET_DEFAULT, resource: R.SIGNATURE_IMAGE },
  'DELETE /organizations/:orgId/members/:memberId/signature-images/:id': {
    action: A.DELETE,
    resource: R.SIGNATURE_IMAGE,
  },

  // ─── Signatures (public links, no session) ──────────────────────
  'GET /public/sign/:token/info': {
    action: A.VIEW,
    resource: R.SIGNATURE_REQUEST,
    org: 'signerToken',
    actor: 'external',
  },
  'PATCH /public/sign/:token/language': skip(
    'External signer, no member or user: no audit actor',
  ),
  'POST /public/sign/:token/request-code': {
    action: A.REQUEST_CODE,
    resource: R.SIGNATURE_REQUEST,
    org: 'signerToken',
    actor: 'external',
  },
  'POST /public/sign/:token/verify-code': {
    action: A.VERIFY_CODE,
    resource: R.SIGNATURE_REQUEST,
    org: 'signerToken',
    actor: 'external',
    details: () => ({ outcome: 'ok' }),
    failure: wrongCode,
  },
  'POST /public/sign/:token/create-signature': {
    action: A.CREATE,
    resource: R.SIGNATURE_IMAGE,
    org: 'signerToken',
    actor: 'external',
  },
  'POST /public/sign/:token/execute': {
    action: A.SIGN,
    resource: R.SIGNATURE_REQUEST,
    org: 'signerToken',
    actor: 'external',
    severity: 'warning',
    failure: denied,
  },
  'POST /public/sign/:token/decline': {
    action: A.DECLINE,
    resource: R.SIGNATURE_REQUEST,
    org: 'signerToken',
    actor: 'external',
    severity: 'warning',
    details: (c) => ({ signerId: c.result?.signerId, reason: c.body?.reason }),
  },
  'GET /external-signatures/:token/status': skip(
    'Polled by the signing page while it waits.',
  ),
  'PATCH /external-signatures/:token/biometric-verification': {
    action: A.VERIFY_IDENTITY,
    resource: R.SIGNATURE_REQUEST,
    org: 'signerToken',
    actor: 'external',
  },
  'GET /public/download/:token/info': {
    action: A.VIEW,
    resource: R.SIGNATURE_REQUEST,
    org: 'signerToken',
    actor: 'external',
  },
  'POST /public/download/:token/request-code': {
    action: A.REQUEST_CODE,
    resource: R.SIGNATURE_REQUEST,
    org: 'signerToken',
    actor: 'external',
  },
  'POST /public/download/:token/verify-code': {
    action: A.VERIFY_CODE,
    resource: R.SIGNATURE_REQUEST,
    org: 'signerToken',
    actor: 'external',
    details: () => ({ outcome: 'ok' }),
    failure: wrongCode,
  },
  'GET /public/download/:token/file': {
    action: A.DOWNLOAD,
    resource: R.DOCUMENT,
    org: 'downloadSession',
    actor: 'external',
  },
  'POST /public/validate-document/hash': {
    action: A.VALIDATE,
    resource: R.DOCUMENT,
    org: 'none',
    actor: 'anonymous',
    id: () => null,
    details: (c) => ({
      hash: c.body?.hash,
      valid: c.result?.valid ?? c.result?.isValid,
    }),
  },
  'POST /public/validate-document/file': {
    action: A.VALIDATE,
    resource: R.DOCUMENT,
    org: 'none',
    actor: 'anonymous',
    id: () => null,
    details: (c) => ({ valid: c.result?.valid ?? c.result?.isValid }),
  },

  // ─── Identity verification ──────────────────────────────────────
  'POST /biometric-verification/generate': {
    action: A.CREATE,
    resource: R.BIOMETRIC_VERIFICATION,
    org: 'none',
    actor: 'external',
    id: (c) => c.result?.id ?? c.result?.verificationId,
    details: (c) => ({ context: c.body?.context }),
  },
  'POST /biometric-verification/generate/member': {
    action: A.CREATE,
    resource: R.BIOMETRIC_VERIFICATION,
    org: 'body',
    id: (c) => c.result?.id ?? c.result?.verificationId,
    details: (c) => ({ context: c.body?.context }),
  },
  'POST /biometric-verification/submit': {
    action: A.VERIFY_IDENTITY,
    resource: R.BIOMETRIC_VERIFICATION,
    org: 'none',
    actor: 'external',
    id: (c) => c.result?.verificationId,
    details: (c) => ({
      isMatch: c.result?.isMatch,
      similarityScore: c.result?.similarityScore,
    }),
  },

  // ─── Notifications ──────────────────────────────────────────────
  'POST /organizations/:orgId/notifications': {
    action: A.NOTIFY,
    resource: R.NOTIFICATION,
    id: (c) => c.result?.id,
  },
  'PATCH /organizations/:orgId/notifications/:id/read': skip(
    'Marking your own notification as read.',
  ),
  'PATCH /organizations/:orgId/notifications/mark-read': skip(
    'Marking your own notifications as read.',
  ),
  'PATCH /organizations/:orgId/notifications/mark-all-read': skip(
    'Marking your own notifications as read.',
  ),

  // ─── Billing ────────────────────────────────────────────────────
  'POST /organizations/:orgId/subscription/activate': {
    action: A.ACTIVATE,
    resource: R.SUBSCRIPTION,
    id: (c) => c.result?.id,
  },
  'POST /organizations/:orgId/subscription/cancel': {
    action: A.CANCEL,
    resource: R.SUBSCRIPTION,
    id: (c) => c.result?.id,
    severity: 'critical',
  },
  'POST /organizations/:orgId/subscription/products': {
    action: A.CREATE,
    resource: R.PRODUCT,
    id: (c) => c.body?.productId,
  },
  'PATCH /organizations/:orgId/subscription/products': {
    action: A.EDIT,
    resource: R.PRODUCT,
    id: () => null,
  },
  'DELETE /organizations/:orgId/subscription/products/:productId': {
    action: A.DELETE,
    resource: R.PRODUCT,
    id: () => null,
    details: (c) => ({ productId: c.params.productId }),
  },
  'POST /organizations/:orgId/subscription/payment-methods': {
    action: A.CREATE,
    resource: R.PAYMENT_METHOD,
    id: () => null,
    details: () => ({}),
  },
  'PUT /organizations/:orgId/subscription/payment-methods/:pmId/set-default': {
    action: A.SET_DEFAULT,
    resource: R.PAYMENT_METHOD,
    id: () => null,
    details: (c) => ({ paymentMethodId: c.params.pmId }),
  },
  'DELETE /organizations/:orgId/subscription/payment-methods/:pmId': {
    action: A.DELETE,
    resource: R.PAYMENT_METHOD,
    id: () => null,
    details: (c) => ({ paymentMethodId: c.params.pmId }),
  },
  'POST /stripe/webhook': skip(
    'Stripe server callback; the subscription changes it causes are billing records, not user actions.',
  ),

  // ─── Audit itself ───────────────────────────────────────────────
  'GET /organizations/:orgId/audit/logs': {
    action: A.VIEW,
    resource: R.AUDIT_LOG,
    id: () => null,
    details: (c) => ({ filters: c.query }),
  },
  'GET /organizations/:orgId/audit/logs/:logId': {
    action: A.VIEW,
    resource: R.AUDIT_LOG,
    id: 'logId',
    details: () => ({}),
  },
  'POST /organizations/:orgId/audit/logs/export': {
    action: A.EXPORT,
    resource: R.AUDIT_LOG,
    id: () => null,
    severity: 'warning',
  },
  'POST /organizations/:orgId/audit/compliance/reports': {
    action: A.EXPORT,
    resource: R.COMPLIANCE_REPORT,
    id: () => null,
    severity: 'warning',
  },
  'PATCH /organizations/:orgId/audit/security-alerts/:alertId/resolve': {
    action: A.RESOLVE,
    resource: R.SECURITY_ALERT,
  },

  // ─── Account (no organization) ──────────────────────────────────
  'POST /auth/register': {
    action: A.REGISTER,
    resource: R.USER,
    org: 'none',
    userId: (c) => c.result?.user?.id ?? c.result?.id,
    name: emailFromBody,
  },
  'POST /auth/login': {
    action: A.LOGIN,
    resource: R.SESSION,
    org: 'none',
    id: () => null,
    userId: (c) => c.result?.user?.id,
    details: (c) => ({ email: c.body?.email }),
    failure: {
      statuses: [400, 401, 403],
      action: A.LOGIN_FAILED,
      severity: 'warning',
    },
  },
  'POST /auth/logout': {
    action: A.LOGOUT,
    resource: R.SESSION,
    org: 'none',
    id: () => null,
    userId: (c) => c.user?.id,
  },
  'POST /auth/validate-token': skip(
    'Session check made by the web app on every page load.',
  ),
  'PATCH /auth/profile': {
    action: A.EDIT,
    resource: R.USER,
    org: 'none',
    id: (c) => c.user?.id,
  },
  'PATCH /auth/change-password': {
    action: A.CHANGE_PASSWORD,
    resource: R.USER,
    org: 'none',
    id: (c) => c.user?.id,
    severity: 'warning',
    failure: denied,
  },
  'POST /auth/forgot-password': {
    action: A.REQUEST_PASSWORD_RESET,
    resource: R.USER,
    org: 'none',
    id: () => null,
    details: (c) => ({ email: c.body?.email }),
  },
  'POST /auth/reset-password': {
    action: A.RESET_PASSWORD,
    resource: R.USER,
    org: 'none',
    id: () => null,
    severity: 'warning',
    failure: denied,
  },
  'POST /users/auth/confirm-email': {
    action: A.CONFIRM_EMAIL,
    resource: R.USER,
    org: 'none',
    id: () => null,
  },
  'POST /users/auth/resend-verification': {
    action: A.NOTIFY,
    resource: R.USER,
    org: 'none',
    id: () => null,
    details: (c) => ({ email: c.body?.email }),
  },
  // Only for a user in no organization (otherwise 409); the user becomes Owner.
  'POST /users/me/organizations': {
    action: A.CREATE,
    resource: R.ORGANIZATION,
    org: 'none',
    id: (c) => c.result?.id,
    name: nameFromResult,
  },
  'POST /users/me/certificates': {
    action: A.UPLOAD,
    resource: R.CERTIFICATE,
    org: 'none',
    id: (c) => c.result?.id,
  },
  'DELETE /users/me/certificates/:id': {
    action: A.DELETE,
    resource: R.CERTIFICATE,
    org: 'none',
  },

  // ─── Admin back office (no organization) ────────────────────────
  'POST /admin/auth/login': {
    action: A.LOGIN,
    resource: R.ADMIN,
    org: 'none',
    actor: 'admin',
    id: (c) => c.result?.admin?.id ?? null,
    details: (c) => ({ email: c.body?.email }),
    failure: {
      statuses: [400, 401, 403],
      action: A.LOGIN_FAILED,
      severity: 'warning',
    },
  },
  'POST /admin/auth/logout': {
    action: A.LOGOUT,
    resource: R.ADMIN,
    org: 'none',
    actor: 'admin',
    id: (c) => c.user?.id,
  },
  'POST /admin/auth/refresh': skip(
    'Token refresh made automatically by the admin app.',
  ),
  'PATCH /admin/auth/profile': {
    action: A.EDIT,
    resource: R.ADMIN,
    org: 'none',
    actor: 'admin',
    id: (c) => c.user?.id,
  },
  'PATCH /admin/auth/change-password': {
    action: A.CHANGE_PASSWORD,
    resource: R.ADMIN,
    org: 'none',
    actor: 'admin',
    id: (c) => c.user?.id,
    severity: 'warning',
  },
  'POST /admin/admins': {
    action: A.CREATE,
    resource: R.ADMIN,
    org: 'none',
    actor: 'admin',
    id: (c) => c.result?.id,
    name: emailFromBody,
    severity: 'critical',
  },
  'PATCH /admin/admins/:id': {
    action: A.EDIT,
    resource: R.ADMIN,
    org: 'none',
    actor: 'admin',
  },
  'DELETE /admin/admins/:id': {
    action: A.DELETE,
    resource: R.ADMIN,
    org: 'none',
    actor: 'admin',
    severity: 'critical',
  },
  'POST /admin/admins/:id/change-password': {
    action: A.CHANGE_PASSWORD,
    resource: R.ADMIN,
    org: 'none',
    actor: 'admin',
    severity: 'critical',
  },
  'POST /admin/permission-sets': {
    action: A.CREATE,
    resource: R.PERMISSION_SET,
    org: 'none',
    actor: 'admin',
    id: (c) => c.result?.id,
    name: nameFromResult,
  },
  'PATCH /admin/permission-sets/:id': {
    action: A.EDIT,
    resource: R.PERMISSION_SET,
    org: 'none',
    actor: 'admin',
  },
  'DELETE /admin/permission-sets/:id': {
    action: A.DELETE,
    resource: R.PERMISSION_SET,
    org: 'none',
    actor: 'admin',
    severity: 'critical',
  },
  'PUT /admin/permission-sets/:id/permissions': {
    action: A.UPDATE_PERMISSIONS,
    resource: R.PERMISSION_SET,
    org: 'none',
    actor: 'admin',
    severity: 'critical',
  },
  'PUT /admin/permission-sets/:id/admins': {
    action: A.ASSIGN,
    resource: R.PERMISSION_SET,
    org: 'none',
    actor: 'admin',
    severity: 'critical',
  },
  'POST /admin/products': {
    action: A.CREATE,
    resource: R.PRODUCT,
    org: 'none',
    actor: 'admin',
    id: (c) => c.result?.id,
    name: nameFromResult,
  },
  'PUT /admin/products/:id': {
    action: A.EDIT,
    resource: R.PRODUCT,
    org: 'none',
    actor: 'admin',
    name: nameFromResult,
  },
  'DELETE /admin/products/:id': {
    action: A.DELETE,
    resource: R.PRODUCT,
    org: 'none',
    actor: 'admin',
  },
  'POST /admin/stripe/products/sync': {
    action: A.SYNC,
    resource: R.PRODUCT,
    org: 'none',
    actor: 'admin',
    id: () => null,
  },
  'PUT /admin/subscriptions/:id': {
    action: A.EDIT,
    resource: R.SUBSCRIPTION,
    org: 'none',
    actor: 'admin',
    details: (c) => ({
      organizationId: c.result?.organizationId,
      input: c.body,
    }),
  },
  'POST /admin/subscriptions/:id/cancel': {
    action: A.CANCEL,
    resource: R.SUBSCRIPTION,
    org: 'none',
    actor: 'admin',
    severity: 'critical',
  },
  // Recorded by RestorePurgedItemUseCase in the organization's log (RESTORE
  // of the document/version, actor admin), in the same transaction.
  'POST /admin/organizations/:organizationId/purged-documents/:documentId/restore':
    skip('RestorePurgedItemUseCase records the restore in the organization.'),
  'POST /admin/organizations/:organizationId/purged-versions/:versionId/restore':
    skip('RestorePurgedItemUseCase records the restore in the organization.'),

  // ─── Scheduled jobs (called by the scheduler) ───────────────────
  // The jobs record what they change themselves (e.g. trash cleanup logs
  // each item it deletes), as system actions in the right organization.
  'POST /scheduled-jobs/cleanup-trash': skip(
    'CleanupTrashTask records each deletion.',
  ),
  'POST /scheduled-jobs/report-storage': skip(
    'Reports storage usage to billing; changes no data.',
  ),
  'POST /scheduled-jobs/send-date-notifications': skip(
    'Each reminder is a notification, not a change.',
  ),
  'POST /scheduled-jobs/send-signature-reminders': skip(
    'Each reminder is a notification, not a change.',
  ),
  'POST /scheduled-jobs/send-customer-task-reminders': skip(
    'Reminders are emails; the next task of a repeating series it creates is the scheduled continuation of a member-created series (linked by next_task_id), not a user action.',
  ),
};

export function auditRouteKey(method: string, path: string) {
  return `${method.toUpperCase()} ${path}`;
}

/** Entry for an Express request (route path with the global prefix removed). */
export function auditEntryForRequest(
  method: string,
  routePath: string | undefined,
) {
  if (!routePath) return undefined;
  const raw = (process.env.ROUTE_PREFIX || '').replace(/^\/+|\/+$/g, '');
  const prefix = raw ? `/${raw}` : '';
  const path =
    prefix && routePath.startsWith(prefix)
      ? routePath.slice(prefix.length) || '/'
      : routePath;
  return AUDIT_ROUTES[auditRouteKey(method, path)];
}
