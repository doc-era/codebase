import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { CUSTOMER_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

export type CustomerDocumentLinkedPublisherParams = {
  customerId: string;
  documentId: string;
  organizationId: string;
  linkedByUserId: string;
  linkedByMemberId: string;
};

type Response = void;

@Injectable()
export class CustomerDocumentLinkedPublisher
  implements IUseCase<CustomerDocumentLinkedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<CustomerDocumentLinkedPublisherParams>,
  ) {}

  public async execute(
    params: CustomerDocumentLinkedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: CUSTOMER_EXCHANGE,
        routingKey: 'customer.document.linked',
        message: params,
      },
      transaction,
    );
  }
}
