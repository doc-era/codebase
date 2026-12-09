import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { SIGNATURE_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

export type SignatureRequestCompletedPublisherParams = {
  signatureRequestId: string;
  organizationId: string;
  documentId: string;
  documentVersionId: string;
};

type Response = void;

@Injectable()
export class SignatureRequestCompletedPublisher
  implements IUseCase<SignatureRequestCompletedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<SignatureRequestCompletedPublisherParams>,
  ) {}

  public async execute(
    params: SignatureRequestCompletedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: SIGNATURE_EXCHANGE,
        routingKey: 'signature-request.completed',
        message: params,
      },
      transaction,
    );
  }
}
