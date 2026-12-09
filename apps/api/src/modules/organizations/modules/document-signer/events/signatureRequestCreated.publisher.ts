import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { SIGNATURE_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

export type SignatureRequestCreatedPublisherParams = {
  signatureRequestId: string;
  organizationId: string;
  documentId: string;
  documentVersionId: string;
  flowType: string;
  signers: Array<{
    id: string;
    email: string;
    name: string;
    isExternal: boolean;
    order: number;
    accessToken: string;
  }>;
};

type Response = void;

@Injectable()
export class SignatureRequestCreatedPublisher
  implements IUseCase<SignatureRequestCreatedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<SignatureRequestCreatedPublisherParams>,
  ) {}

  public async execute(
    params: SignatureRequestCreatedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: SIGNATURE_EXCHANGE,
        routingKey: 'signature-request.created',
        message: params,
      },
      transaction,
    );
  }
}
