import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';

export type DocumentContentExtractedPublisherParams = {
  documentVersionId: string;
  organizationId: string;
};

@Injectable()
export class DocumentContentExtractedPublisher
  implements IUseCase<DocumentContentExtractedPublisherParams, void>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<DocumentContentExtractedPublisherParams>,
  ) {}

  public async execute(
    params: DocumentContentExtractedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: DOCUMENT_EXCHANGE,
        routingKey: 'document.content.extracted',
        message: params,
      },
      transaction,
    );
  }
}
