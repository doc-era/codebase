import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import {
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../../../database/models/signature-request-signer.model';

type Params = {
  signatureRequestId: string;
  signerId: string;
  reason: string;
};

type Response = {
  signerId: string;
  status: SignerStatus;
  declinedAt: Date;
  declineReason: string;
};

@Injectable()
export class DeclineSignatureUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(DeclineSignatureUseCase.name);

  constructor(
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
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

    const { signatureRequestId, signerId, reason } = params;

    const signatureRequest = await this.signatureRequestModel.findByPk(
      signatureRequestId,
      { transaction },
    );

    if (!signatureRequest) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.requestNotFound',
      );
    }

    if (signatureRequest.status === SignatureRequestStatus.COMPLETED) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.requestCompleted',
      );
    }

    if (signatureRequest.status === SignatureRequestStatus.CANCELLED) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.portal.signatures.declineRequestCancelled',
      );
    }

    // Locked FOR UPDATE, as the sign flows lock it: a signature committing
    // concurrently is seen here (SIGNED) instead of being overwritten.
    const signer = await this.signerModel.findOne({
      where: {
        id: signerId,
        signatureRequestId,
      },
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    if (!signer) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.portal.signatures.declineSignerNotFound',
      );
    }

    if (signer.status === SignerStatus.SIGNED) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.portal.signatures.declineAlreadySigned',
      );
    }

    if (signer.status === SignerStatus.DECLINED) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.portal.signatures.declineAlreadyDeclined',
      );
    }

    const declinedAt = new Date();

    await this.signerModel.update(
      {
        status: SignerStatus.DECLINED,
        declinedAt,
        declineReason: reason,
      },
      {
        where: { id: signerId },
        transaction,
      },
    );

    this.logger.log(
      `Signature declined by signer ${signerId} for request ${signatureRequestId}`,
    );

    return {
      signerId,
      status: SignerStatus.DECLINED,
      declinedAt,
      declineReason: reason,
    };
  }
}
