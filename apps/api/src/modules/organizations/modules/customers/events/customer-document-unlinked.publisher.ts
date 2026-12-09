import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { CUSTOMER_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

export type CustomerDocumentUnlinkedPublisherParams = {
  customerId: string;
  documentId: string;
  organizationId: string;
  unlinkedByUserId: string;
  unlinkedByMemberId: string;
};

type Response = void;

@Injectable()
export class CustomerDocumentUnlinkedPublisher
  implements IUseCase<CustomerDocumentUnlinkedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<CustomerDocumentUnlinkedPublisherParams>,
  ) {}

  public async execute(
    params: CustomerDocumentUnlinkedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: CUSTOMER_EXCHANGE,
        routingKey: 'customer.document.unlinked',
        message: params,
      },
      transaction,
    );
  }
}
