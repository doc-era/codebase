import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../database/models/signature-request-signer.model';
import {
  SignatureFlowType,
  SignatureRequestStatus,
} from '../../../database/models/signature-request.model';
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
};

export function toPortalSignatureItem(
  signer: SignatureRequestSigner,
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
  };
}
