import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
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
      throw new NotFoundException('Solicitação de assinatura não encontrada');
    }

    if (signatureRequest.status === SignatureRequestStatus.COMPLETED) {
      throw new BadRequestException('Solicitação já foi concluída');
    }

    if (signatureRequest.status === SignatureRequestStatus.CANCELLED) {
      throw new BadRequestException('Solicitação foi cancelada');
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
      throw new NotFoundException('Signatário não encontrado');
    }

    if (signer.status === SignerStatus.SIGNED) {
      throw new BadRequestException('Você já assinou este documento');
    }

    if (signer.status === SignerStatus.DECLINED) {
      throw new BadRequestException(
        'Você já recusou a assinatura deste documento',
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
