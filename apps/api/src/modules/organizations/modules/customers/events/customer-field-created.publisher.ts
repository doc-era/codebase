import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { CUSTOMER_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

export type CustomerFieldCreatedPublisherParams = {
  fieldId: string;
  organizationId: string;
  createdByUserId: string;
  createdByMemberId: string;
};

type Response = void;

@Injectable()
export class CustomerFieldCreatedPublisher
  implements IUseCase<CustomerFieldCreatedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<CustomerFieldCreatedPublisherParams>,
  ) {}

  public async execute(
    params: CustomerFieldCreatedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: CUSTOMER_EXCHANGE,
        routingKey: 'customer.field.created',
        message: params,
      },
      transaction,
    );
  }
}
