import { Injectable } from '@nestjs/common';
import { DocumentContentExtractedPublisherParams } from './documentContentExtracted.publisher';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { ExtractDocumentDatesUseCase } from '../useCases/extract-document-dates.useCase';
import { Sequelize } from 'sequelize-typescript';

@Injectable()
export class ExtractRelevantDatesListener
  implements IUseCase<DocumentContentExtractedPublisherParams, void>
{
  constructor(
    private readonly extractDocumentDatesUseCase: ExtractDocumentDatesUseCase,
    private readonly sequelize: Sequelize,
  ) {}

  @DoceraSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'document.content.extracted',
    queue: 'document.content.extracted',
  })
  public async execute(
    params: DocumentContentExtractedPublisherParams,
  ): Promise<void> {
    await this.sequelize.transaction(async (transaction) => {
      await this.extractDocumentDatesUseCase.execute(params, transaction);
    });
  }
}
