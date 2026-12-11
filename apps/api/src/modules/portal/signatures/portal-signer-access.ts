import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { FindOptions, Transaction } from 'sequelize';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../database/models/signature-request-signer.model';
import {
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../database/models/signature-request.model';
import Document from '../../../database/models/document.model';
import User from '../../../database/models/user.model';
import type { PortalSession } from '../auth/portal-jwt.strategy';

/**
 * The single visibility rule of the portal signature routes: a signer of the
 * session's client, on a request of the session's organization, that is not
 * declined, not cancelled or expired, and whose document is not in the trash.
 * Everything else is "not found". The request is loaded with it
 * (document name, requester, all signers' order and status).
 */
export function portalVisibleSignerQuery(
  session: PortalSession,
  signerId?: string,
): FindOptions {
  return {
    where: {
      ...(signerId ? { id: signerId } : {}),
      customerId: session.customerId,
      status: [SignerStatus.PENDING, SignerStatus.SIGNED],
    },
    include: [
      {
        model: SignatureRequest,
        required: true,
        where: {
          organizationId: session.organizationId,
          status: [
            SignatureRequestStatus.PENDING,
            SignatureRequestStatus.IN_PROGRESS,
            SignatureRequestStatus.COMPLETED,
          ],
          cancelledAt: null,
        },
        include: [
          // default scope: not trashed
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
      },
    ],
  };
}

/**
 * The session client's visible signer, or 404 (same answer for another
 * client's or organization's signer, an untied one, and one that is no longer
 * visible). The request is loaded with it (`signer.signatureRequest`). With a
 * transaction and `lock`, the signer row is locked.
 */
export async function findPortalSignerOrFail(
  session: PortalSession,
  signerId: string,
  transaction?: Transaction,
  lock = false,
): Promise<SignatureRequestSigner> {
  const signer = await SignatureRequestSigner.findOne({
    ...portalVisibleSignerQuery(session, signerId),
    transaction,
    ...(transaction && lock
      ? { lock: { level: transaction.LOCK.UPDATE, of: SignatureRequestSigner } }
      : {}),
  });
  if (!signer) {
    throw new AppException(
      HttpStatus.NOT_FOUND,
      'errors.portal.signatures.signatureNotFound',
    );
  }
  return signer;
}
