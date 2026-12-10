import { NotFoundException } from '@nestjs/common';
import { Transaction } from 'sequelize';
import { SignatureRequestSigner } from '../../../database/models/signature-request-signer.model';
import { SignatureRequest } from '../../../database/models/signature-request.model';
import type { PortalSession } from '../auth/portal-jwt.strategy';

/**
 * The session client's signer, or 404 (same answer for another client's or
 * organization's signer and for one not tied to any client). The signature
 * request is loaded with it (`signer.signatureRequest`). With a transaction
 * the signer row is locked.
 */
export async function findPortalSignerOrFail(
  session: PortalSession,
  signerId: string,
  transaction?: Transaction,
  lock = false,
): Promise<SignatureRequestSigner> {
  const signer = await SignatureRequestSigner.findOne({
    where: { id: signerId, customerId: session.customerId },
    include: [
      {
        model: SignatureRequest,
        required: true,
        where: { organizationId: session.organizationId },
      },
    ],
    transaction,
    ...(transaction && lock
      ? { lock: { level: transaction.LOCK.UPDATE, of: SignatureRequestSigner } }
      : {}),
  });
  if (!signer) {
    throw new NotFoundException('Assinatura não encontrada');
  }
  return signer;
}
