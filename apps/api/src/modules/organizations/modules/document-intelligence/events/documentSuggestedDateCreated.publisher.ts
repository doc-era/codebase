import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';

export type DocumentSuggestedDateCreatedPublisherParams = {
  documentId: string;
  organizationId: string;
  documentVersionId: string;
  datesCount: number;
};

@Injectable()
export class DocumentSuggestedDateCreatedPublisher
  implements IUseCase<DocumentSuggestedDateCreatedPublisherParams, void>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<DocumentSuggestedDateCreatedPublisherParams>,
  ) {}

  public async execute(
    params: DocumentSuggestedDateCreatedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: DOCUMENT_EXCHANGE,
        routingKey: 'document.date.suggested.created',
        message: params,
      },
      transaction,
    );
  }
}
