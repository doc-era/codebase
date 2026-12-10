import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../database/models/signature-request-signer.model';
import {
  SignatureFlowType,
  SignatureRequestStatus,
} from '../../../database/models/signature-request.model';
import { SignedDocumentVersion } from '../../../database/models/signed-document-version.model';
import CustomerDocument from '../../../database/models/customer-document.model';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import User from '../../../database/models/user.model';
import { canSignerSignNow } from '../../organizations/modules/document-signer/services/signing-order';

export type PortalSignatureItem = {
  signerId: string;
  requestId: string;
  documentName: string;
  requestedBy: string;
  message: string | null;
  status: 'pending' | 'signed';
  createdAt: Date;
  expiresAt: Date | null;
  signedAt: Date | null;
  canSignNow: boolean;
  /**
   * The request is COMPLETED, its signed PDF exists and the document is
   * shared with the client (Documentos): the file route serves it.
   */
  signedCopyAvailable: boolean;
  /** Every signer signed (the signed PDF may still be generating). */
  requestCompleted: boolean;
};

/**
 * Whether the session client may still see the signed copy of a completed
 * request's document: it is shared with the client in Documentos
 * (customer_documents.visible_in_portal). Unsharing the document hides the
 * signed copy here too.
 */
export async function isDocumentSharedWithClient(
  session: PortalSession,
  documentId: string,
): Promise<boolean> {
  const link = await CustomerDocument.findOne({
    where: {
      customerId: session.customerId,
      documentId,
      visibleInPortal: true,
    },
    attributes: ['id'],
  });
  return !!link;
}

/**
 * Ids of the signers' completed requests whose signed PDF was generated and
 * whose document is shared with the session client.
 */
export async function findRequestsWithSignedCopy(
  session: PortalSession,
  signers: SignatureRequestSigner[],
): Promise<Set<string>> {
  const completed = signers
    .map((s) => s.signatureRequest)
    .filter((r) => r.status === SignatureRequestStatus.COMPLETED);
  if (completed.length === 0) return new Set();
  const [copies, shared] = await Promise.all([
    SignedDocumentVersion.findAll({
      where: { signatureRequestId: [...new Set(completed.map((r) => r.id))] },
      attributes: ['signatureRequestId'],
    }),
    CustomerDocument.findAll({
      where: {
        customerId: session.customerId,
        documentId: [...new Set(completed.map((r) => r.documentId))],
        visibleInPortal: true,
      },
      attributes: ['documentId'],
    }),
  ]);
  const withCopy = new Set(copies.map((r) => r.signatureRequestId));
  const sharedDocs = new Set(shared.map((l) => l.documentId));
  return new Set(
    completed
      .filter((r) => withCopy.has(r.id) && sharedDocs.has(r.documentId))
      .map((r) => r.id),
  );
}

export function toPortalSignatureItem(
  signer: SignatureRequestSigner,
  withSignedCopy: Set<string> = new Set(),
): PortalSignatureItem {
  const request = signer.signatureRequest;
  const requester = request.requestedBy as User | null | undefined;
  const status = signer.status === SignerStatus.SIGNED ? 'signed' : 'pending';
  const sequential = request.flowType === SignatureFlowType.SEQUENTIAL;
  const open =
    (!request.expiresAt || request.expiresAt.getTime() > Date.now()) &&
    (request.status === SignatureRequestStatus.PENDING ||
      request.status === SignatureRequestStatus.IN_PROGRESS);
  return {
    signerId: signer.id,
    requestId: request.id,
    documentName: request.document.name,
    requestedBy: requester
      ? `${requester.firstName} ${requester.lastName}`.trim()
      : '',
    message: request.message ?? null,
    status,
    createdAt: request.createdAt,
    expiresAt: request.expiresAt ?? null,
    signedAt: signer.signedAt ?? null,
    canSignNow:
      status === 'pending' &&
      open &&
      (!sequential || canSignerSignNow(request.signers ?? [], signer)),
    requestCompleted: request.status === SignatureRequestStatus.COMPLETED,
    signedCopyAvailable:
      request.status === SignatureRequestStatus.COMPLETED &&
      withSignedCopy.has(request.id),
  };
}
