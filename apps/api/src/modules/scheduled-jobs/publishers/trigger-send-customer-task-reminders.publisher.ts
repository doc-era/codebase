import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { PublishEventMessageUseCase } from '../../events/useCases/publish.useCase';
import { CRON_EXCHANGE } from '../../events/exchanges';
import { IUseCase } from '../../../shared/useCases/use_case.interface';

type Params = {
  triggeredBy: string;
};

type Response = void;

@Injectable()
export class TriggerSendCustomerTaskRemindersPublisher
  implements IUseCase<Params, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<{
      triggeredAt: string;
      triggeredBy: string;
    }>,
  ) {}

  async execute(params: Params, transaction?: Transaction): Promise<Response> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: CRON_EXCHANGE,
        routingKey: 'cron.customer-task-reminders.trigger',
        message: {
          triggeredAt: new Date().toISOString(),
          triggeredBy: params.triggeredBy,
        },
      },
      transaction,
    );
  }
}
