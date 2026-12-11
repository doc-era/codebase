import { Injectable, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { DeclineSignatureUseCase } from './decline-signature.useCase';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  token: string;
  reason: string;
};

type Response = Awaited<ReturnType<DeclineSignatureUseCase['execute']>>;

/**
 * Declines a signature on behalf of the signer identified by their access
 * token (the same token used by the other `public/sign/:token/*` routes).
 * The signer and signature request are resolved from the token, never from
 * client-supplied ids.
 */
@Injectable()
export class DeclineSignatureByTokenUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    private readonly declineSignatureUseCase: DeclineSignatureUseCase,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { token, reason } = params;

    const signer = await this.signerModel.findOne({
      where: { accessToken: token },
      attributes: ['id', 'signatureRequestId', 'tokenExpiresAt'],
      transaction,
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

    return this.declineSignatureUseCase.execute(
      {
        signatureRequestId: signer.signatureRequestId,
        signerId: signer.id,
        reason,
      },
      transaction,
    );
  }
}
