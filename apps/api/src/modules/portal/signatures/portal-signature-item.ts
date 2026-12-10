import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../database/models/signature-request-signer.model';
import {
  SignatureFlowType,
  SignatureRequestStatus,
} from '../../../database/models/signature-request.model';
import { SignedDocumentVersion } from '../../../database/models/signed-document-version.model';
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
  /** The request is COMPLETED and its signed PDF exists: the file route serves it. */
  signedCopyAvailable: boolean;
  /** Every signer signed (the signed PDF may still be generating). */
  requestCompleted: boolean;
};

/** Ids (among `requestIds`) of completed requests whose signed PDF was generated. */
export async function findRequestsWithSignedCopy(
  signers: SignatureRequestSigner[],
): Promise<Set<string>> {
  const ids = [
    ...new Set(
      signers
        .filter(
          (s) => s.signatureRequest.status === SignatureRequestStatus.COMPLETED,
        )
        .map((s) => s.signatureRequest.id),
    ),
  ];
  if (ids.length === 0) return new Set();
  const rows = await SignedDocumentVersion.findAll({
    where: { signatureRequestId: ids },
    attributes: ['signatureRequestId'],
  });
  return new Set(rows.map((r) => r.signatureRequestId));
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
