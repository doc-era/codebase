import { HttpStatus } from '@nestjs/common';
import { Includeable } from 'sequelize';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import { AppException } from '../../../../../shared/i18n/app.exception';

/**
 * Finds the signer behind a public signing link and refuses it when the link
 * is unknown, expired, or its request expired or was cancelled. Shared by the
 * public endpoints that must answer identically (info, language) so they
 * cannot drift. `requestInclude` adds associations under `signatureRequest`.
 */
export async function findActiveSignerByToken(
  signerModel: typeof SignatureRequestSigner,
  token: string,
  requestInclude: Includeable[] = [],
): Promise<SignatureRequestSigner> {
  const signer = await signerModel.findOne({
    where: { accessToken: token },
    include: [
      {
        model: SignatureRequest,
        as: 'signatureRequest',
        include: requestInclude,
      },
    ],
  });

  if (!signer) {
    throw new AppException(
      HttpStatus.NOT_FOUND,
      'errors.signing.signerLinkInvalidOrNotFound',
    );
  }

  if (signer.tokenExpiresAt && new Date() > signer.tokenExpiresAt) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.signing.tokenExpired',
    );
  }

  if (
    signer.signatureRequest.expiresAt &&
    new Date() > signer.signatureRequest.expiresAt
  ) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.signing.requestExpired',
    );
  }

  if (signer.signatureRequest.cancelledAt) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.signing.requestCancelled',
    );
  }

  return signer;
}
