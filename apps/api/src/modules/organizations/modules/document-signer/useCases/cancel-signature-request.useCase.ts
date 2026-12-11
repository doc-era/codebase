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

type Params = {
  signatureRequestId: string;
  organizationId: string;
  cancelledByUserId: string;
  reason: string;
};

type Response = {
  id: string;
  status: SignatureRequestStatus;
  cancelledAt: Date;
  cancellationReason: string;
};

@Injectable()
export class CancelSignatureRequestUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(CancelSignatureRequestUseCase.name);

  constructor(
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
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

    const { signatureRequestId, organizationId, cancelledByUserId, reason } =
      params;

    // Locked like SignatureCoreService locks it to complete the request: a
    // sign finishing concurrently commits first and the status read here is
    // then COMPLETED, so a completed request is never overwritten.
    const signatureRequest = await this.signatureRequestModel.findOne({
      where: {
        id: signatureRequestId,
        organizationId,
      },
      lock: transaction.LOCK.NO_KEY_UPDATE,
      transaction,
    });

    if (!signatureRequest) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.requestNotFound',
      );
    }

    if (signatureRequest.status === SignatureRequestStatus.COMPLETED) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.cancelAlreadyCompleted',
      );
    }

    if (signatureRequest.status === SignatureRequestStatus.CANCELLED) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.cancelAlreadyCancelled',
      );
    }

    const cancelledAt = new Date();

    await this.signatureRequestModel.update(
      {
        status: SignatureRequestStatus.CANCELLED,
        cancelledAt,
        cancelledByUserId,
        cancellationReason: reason,
      },
      {
        where: { id: signatureRequestId },
        transaction,
      },
    );

    this.logger.log(
      `Signature request ${signatureRequestId} cancelled by user ${cancelledByUserId}`,
    );

    return {
      id: signatureRequestId,
      status: SignatureRequestStatus.CANCELLED,
      cancelledAt,
      cancellationReason: reason,
    };
  }
}
