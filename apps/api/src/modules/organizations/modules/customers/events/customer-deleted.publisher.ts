import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { CUSTOMER_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

export type CustomerDeletedPublisherParams = {
  customerId: string;
  organizationId: string;
  deletedByUserId: string;
  deletedByMemberId: string;
};

type Response = void;

@Injectable()
export class CustomerDeletedPublisher
  implements IUseCase<CustomerDeletedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<CustomerDeletedPublisherParams>,
  ) {}

  public async execute(
    params: CustomerDeletedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: CUSTOMER_EXCHANGE,
        routingKey: 'customer.deleted',
        message: params,
      },
      transaction,
    );
  }
}
