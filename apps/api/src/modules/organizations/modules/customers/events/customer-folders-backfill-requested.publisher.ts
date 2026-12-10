import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { CUSTOMER_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

export type CustomerFoldersBackfillRequestedPublisherParams = {
  organizationId: string;
  requestedByUserId: string;
  /** Also add missing template folders to existing client/serviço folders. */
  applyTemplates?: boolean;
};

type Response = void;

@Injectable()
export class CustomerFoldersBackfillRequestedPublisher
  implements IUseCase<CustomerFoldersBackfillRequestedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<CustomerFoldersBackfillRequestedPublisherParams>,
  ) {}

  public async execute(
    params: CustomerFoldersBackfillRequestedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: CUSTOMER_EXCHANGE,
        routingKey: 'customer.folders.backfill_requested',
        message: params,
      },
      transaction,
    );
  }
}
