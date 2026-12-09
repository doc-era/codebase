import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { CUSTOMER_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

export type CustomerCreatedPublisherParams = {
  customerId: string;
  organizationId: string;
  createdByUserId: string;
  createdByMemberId: string;
};

type Response = void;

@Injectable()
export class CustomerCreatedPublisher
  implements IUseCase<CustomerCreatedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<CustomerCreatedPublisherParams>,
  ) {}

  public async execute(
    params: CustomerCreatedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: CUSTOMER_EXCHANGE,
        routingKey: 'customer.created',
        message: params,
      },
      transaction,
    );
  }
}
