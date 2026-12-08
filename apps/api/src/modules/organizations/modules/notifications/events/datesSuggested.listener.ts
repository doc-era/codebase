import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { DocumentSuggestedDateCreatedPublisherParams } from '../../document-intelligence/events/documentSuggestedDateCreated.publisher';
import { NotifyDatesSuggestedUseCase } from '../useCases/notify-dates-suggested.useCase';
import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

@Injectable()
export class DatesSuggestedListener
  implements IUseCase<DocumentSuggestedDateCreatedPublisherParams, void>
{
  constructor(
    private readonly notifyDatesSuggestedUseCase: NotifyDatesSuggestedUseCase,
  ) {}

  @DoceraSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'document.date.suggested.created',
    queue: 'document.date.suggested.created',
  })
  public async execute(
    params: DocumentSuggestedDateCreatedPublisherParams,
  ): Promise<void> {
    if (params.datesCount === 0) {
      return;
    }

    await this.notifyDatesSuggestedUseCase.execute(params);
  }
}
