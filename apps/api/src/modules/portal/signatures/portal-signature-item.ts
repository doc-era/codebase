import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../database/models/signature-request-signer.model';
import {
  SignatureFlowType,
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../database/models/signature-request.model';
import Document from '../../../database/models/document.model';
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

/** Requests the client still sees (not cancelled or expired). */
export const PORTAL_VISIBLE_REQUEST_STATUSES = [
  SignatureRequestStatus.PENDING,
  SignatureRequestStatus.IN_PROGRESS,
  SignatureRequestStatus.COMPLETED,
];

export const portalSignatureRequestInclude = {
  model: SignatureRequest,
  required: true,
  include: [
    { model: Document, required: true, attributes: ['id', 'name'] },
    {
      model: User,
      as: 'requestedBy',
      required: false,
      attributes: ['id', 'firstName', 'lastName'],
    },
    {
      model: SignatureRequestSigner,
      required: false,
      attributes: ['id', 'order', 'status'],
    },
  ],
};

export function toPortalSignatureItem(
  signer: SignatureRequestSigner,
): PortalSignatureItem {
  const request = signer.signatureRequest;
  const requester = (request as any).requestedBy as User | null | undefined;
  const status = signer.status === SignerStatus.SIGNED ? 'signed' : 'pending';
  const sequential = request.flowType === SignatureFlowType.SEQUENTIAL;
  const open =
    request.status === SignatureRequestStatus.PENDING ||
    request.status === SignatureRequestStatus.IN_PROGRESS;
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
