import { Transaction } from 'sequelize';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { Injectable } from '@nestjs/common';

export type DocumentCreatedPublisherParams = {
  documentId: string;
  organizationId: string;
  createdByUserId: string;
};

type Response = void;

@Injectable()
export class DocumentCreatedPublisher
  implements IUseCase<DocumentCreatedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<DocumentCreatedPublisherParams>,
  ) {}

  public async execute(
    params: DocumentCreatedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: DOCUMENT_EXCHANGE,
        routingKey: 'document.created',
        message: params,
      },
      transaction,
    );
  }
}
