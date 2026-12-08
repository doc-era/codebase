import { AmqpConnection, RabbitMQModule } from '@golevelup/nestjs-rabbitmq';
import { Injectable } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { DoceraSubscribe } from './docera-subscribe.decorator';
import {
  DEAD_LETTER_EXCHANGE_CONFIG,
  deadLetterQueueConfigs,
  MAX_DELIVERY_RETRIES,
} from './dead-letter';

/**
 * Runs against a real broker only when RABBITMQ_TEST_URI is set, e.g.
 *   docker run -d -p 5672:5672 rabbitmq:3-alpine
 *   RABBITMQ_TEST_URI=amqp://guest:guest@127.0.0.1:5672 jest dead-letter.rabbit
 */
const uri = process.env.RABBITMQ_TEST_URI;
const describeWithBroker = uri ? describe : describe.skip;

const EXCHANGE = 'docera.dlq-test';
const QUEUE = `dlq-test-${randomUUID()}`;
const attempts: string[] = [];

@Injectable()
class AlwaysFailingConsumer {
  @DoceraSubscribe({ exchange: EXCHANGE, routingKey: 'dlq.test', queue: QUEUE })
  async handle(message: { id: string }) {
    attempts.push(message.id);
    throw new Error('handler is broken');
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

describeWithBroker('DoceraSubscribe against RabbitMQ', () => {
  let module: TestingModule;
  let amqp: AmqpConnection;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [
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
      providers: [AlwaysFailingConsumer],
    }).compile();
    await module.init();
    amqp = module.get(AmqpConnection);
  });

  afterAll(async () => {
    await amqp.channel.deleteQueue(QUEUE);
    await amqp.channel.deleteQueue(`${QUEUE}.dlq`);
    await module.close();
  });

  it('retries a failing message, then parks it in <queue>.dlq', async () => {
    await amqp.publish(EXCHANGE, 'dlq.test', { id: 'm1' });

    await waitFor(async () => {
      const { messageCount } = await amqp.channel.checkQueue(`${QUEUE}.dlq`);
      return messageCount === 1;
    });

    expect(attempts).toEqual(Array(MAX_DELIVERY_RETRIES + 1).fill('m1'));

    const dead = await amqp.channel.get(`${QUEUE}.dlq`, { noAck: true });
    expect(dead && JSON.parse(dead.content.toString())).toEqual({ id: 'm1' });
    expect(dead && dead.properties.headers?.['x-docera-error']).toBe(
      'handler is broken',
    );

    const { messageCount } = await amqp.channel.checkQueue(QUEUE);
    expect(messageCount).toBe(0);
  });
});
