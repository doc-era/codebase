import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { SIGNATURE_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

export type DocumentSignedPublisherParams = {
  signatureRequestId: string;
  signerId: string;
  signatureId: string;
  email: string;
};

type Response = void;

@Injectable()
export class DocumentSignedPublisher
  implements IUseCase<DocumentSignedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<DocumentSignedPublisherParams>,
  ) {}

  public async execute(
    params: DocumentSignedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: SIGNATURE_EXCHANGE,
        routingKey: 'document.signed',
        message: params,
      },
      transaction,
    );
  }
}
