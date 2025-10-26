import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { DOCERA_EXCHANGES } from '../exchanges';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { Injectable } from '@nestjs/common';

type ExistingExchanges = (typeof DOCERA_EXCHANGES)[number]['name'];

type Params<T> = {
  exchange: ExistingExchanges;
  routingKey: string;
  message: T;
};

type Response = void;

@Injectable()
export class PublishEventMessageUseCase<T>
  implements IUseCase<Params<T>, Response>
{
  constructor(private readonly amqpConnection: AmqpConnection) {}

  public async execute(params: Params<T>): Promise<Response> {
    const { exchange, routingKey, message } = params;

    await this.amqpConnection.publish(exchange, routingKey, message);

    return;
  }
}
