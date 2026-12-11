import { I18nModule } from '../../shared/i18n/i18n.module';
import { getModelToken } from '@nestjs/sequelize';
import User from '../../database/models/user.model';
import Organization from '../../database/models/organization.model';
import Customer from '../../database/models/customer.model';
import SignatureRequestSigner from '../../database/models/signature-request-signer.model';
import { AmqpConnection, RabbitMQModule } from '@golevelup/nestjs-rabbitmq';
import { Injectable } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { AuditLookupService } from '../audit/services/audit-lookup.service';
import { CsrfGuard } from '../../shared/csrf/csrf.guard';
import { AllExceptionsFilter } from '../../shared/filters/all-exceptions.filter';
import { HttpThrottlerGuard } from '../../shared/throttle/http-throttler.guard';
import { buildThrottlerOptions } from '../../shared/throttle/throttle-limits';
import { DoceraSubscribe } from './docera-subscribe.decorator';
import {
  DEAD_LETTER_EXCHANGE_CONFIG,
  deadLetterQueueConfigs,
} from './dead-letter';

/**
 * The app's global guards and exception filter also run on RabbitMQ
 * handlers. They must let messages through (a crashing guard sent every
 * message to its DLQ in hml). Needs a broker: see dead-letter.rabbit.spec.ts.
 */
const uri = process.env.RABBITMQ_TEST_URI;
const describeWithBroker = uri ? describe : describe.skip;

const EXCHANGE = 'docera.enhancers-test';
const QUEUE = `enhancers-test-${randomUUID()}`;
const handled: string[] = [];

@Injectable()
class Consumer {
  @DoceraSubscribe({
    exchange: EXCHANGE,
    routingKey: 'enhancers.test',
    queue: QUEUE,
  })
  async handle(message: { id: string }) {
    handled.push(message.id);
  }
}

const waitFor = async (check: () => Promise<boolean>, timeoutMs = 10_000) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('timed out');
};

describeWithBroker('global guards and filter on RabbitMQ handlers', () => {
  let module: TestingModule;
  let amqp: AmqpConnection;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [
        I18nModule,
        ThrottlerModule.forRoot(buildThrottlerOptions()),
        RabbitMQModule.forRoot({
          uri: uri!,
          exchanges: [
            { name: EXCHANGE, type: 'topic' },
            DEAD_LETTER_EXCHANGE_CONFIG,
          ],
          queues: deadLetterQueueConfigs(),
          connectionInitOptions: { wait: true },
        }),
      ],
      providers: [
        Consumer,
        { provide: APP_GUARD, useClass: HttpThrottlerGuard },
        { provide: APP_GUARD, useClass: CsrfGuard },
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
        { provide: AuditService, useValue: { log: jest.fn() } },
        { provide: AuditLookupService, useValue: { memberId: jest.fn() } },
      ],
    })
      // No database here: I18nModule's models (localeFor*) are not used
      .overrideProvider(getModelToken(User))
      .useValue({})
      .overrideProvider(getModelToken(Organization))
      .useValue({})
      .overrideProvider(getModelToken(Customer))
      .useValue({})
      .overrideProvider(getModelToken(SignatureRequestSigner))
      .useValue({})
      .compile();
    await module.init();
    amqp = module.get(AmqpConnection);
  });

  afterAll(async () => {
    await amqp.channel.deleteQueue(QUEUE);
    await amqp.channel.deleteQueue(`${QUEUE}.dlq`);
    await module.close();
  });

  it('delivers the message to the handler', async () => {
    await amqp.publish(EXCHANGE, 'enhancers.test', { id: 'm1' });

    await waitFor(async () => handled.includes('m1'));

    const { messageCount } = await amqp.channel.checkQueue(`${QUEUE}.dlq`);
    expect(messageCount).toBe(0);
  });
});
