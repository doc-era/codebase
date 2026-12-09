import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { CUSTOMER_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

export type CustomerUpdatedPublisherParams = {
  customerId: string;
  organizationId: string;
  updatedByUserId: string;
  updatedByMemberId: string;
};

type Response = void;

@Injectable()
export class CustomerUpdatedPublisher
  implements IUseCase<CustomerUpdatedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<CustomerUpdatedPublisherParams>,
  ) {}

  public async execute(
    params: CustomerUpdatedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: CUSTOMER_EXCHANGE,
        routingKey: 'customer.updated',
        message: params,
      },
      transaction,
    );
  }
}
