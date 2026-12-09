import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { DOCERA_EXCHANGES } from '../exchanges';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OutboxEvent from '../../../database/models/outbox-event.model';
import {
  OUTBOX_IMMEDIATE_GRACE_MS,
  OutboxRelayService,
} from '../outbox/outbox-relay.service';

type ExistingExchanges = (typeof DOCERA_EXCHANGES)[number]['name'];

type Params<T> = {
  exchange: ExistingExchanges;
  routingKey: string;
  message: T;
};

type Response = void;

/**
 * Publishes an event through the transactional outbox.
 *
 * With a transaction: the event is written to `outbox_events` in that
 * transaction, so it exists if and only if the business change commits. It
 * is published right after commit; if that fails (broker down, process
 * killed), the relay publishes it later.
 *
 * Without a transaction (cron triggers, fan-out from a consumer): the row is
 * committed on its own and published right away. The call does not fail when
 * the broker is down, the relay retries; it only fails if the row cannot be
 * stored.
 */
@Injectable()
export class PublishEventMessageUseCase<T>
  implements IUseCase<Params<T>, Response>
{
  constructor(
    @InjectModel(OutboxEvent)
    private readonly outboxModel: typeof OutboxEvent,
    private readonly outboxRelay: OutboxRelayService,
  ) {}

  public async execute(
    params: Params<T>,
    transaction?: Transaction,
  ): Promise<Response> {
    const { exchange, routingKey, message } = params;

    const event = await this.outboxModel.create(
      {
        exchange,
        routingKey,
        payload: message,
        // Published right below / after commit; the pollers are the fallback
        availableAt: new Date(Date.now() + OUTBOX_IMMEDIATE_GRACE_MS),
      },
      { transaction },
    );

    if (transaction) {
      transaction.afterCommit(async () => {
        await this.outboxRelay.publishOne(event.id);
      });
    } else {
      await this.outboxRelay.publishOne(event.id);
    }
  }
}
