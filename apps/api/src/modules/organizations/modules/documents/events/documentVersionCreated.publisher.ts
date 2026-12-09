import { Transaction } from 'sequelize';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { Injectable } from '@nestjs/common';

export type DocumentVersionCreatedPublisherParams = {
  documentVersionId: string;
  storageFileId: string;
  organizationId: string;
  mimeType: string;
};

type Response = void;

@Injectable()
export class DocumentVersionCreatedPublisher
  implements IUseCase<DocumentVersionCreatedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<DocumentVersionCreatedPublisherParams>,
  ) {}

  public async execute(
    params: DocumentVersionCreatedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: DOCUMENT_EXCHANGE,
        routingKey: `document.version.created`,
        message: params,
      },
      transaction,
    );
  }
}
