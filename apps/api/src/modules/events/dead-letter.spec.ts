import { RABBIT_HANDLER } from '@golevelup/nestjs-rabbitmq';
import {
  DEAD_LETTER_EXCHANGE,
  deadLetterQueueConfigs,
  MAX_DELIVERY_RETRIES,
  RETRY_COUNT_HEADER,
  retryThenDeadLetter,
} from './dead-letter';
import { DocumentSignedConsumer } from '../organizations/modules/document-signer/events/documentSigned.consumer';

const QUEUE = 'document-signed-next-signer';

const buildChannel = () => ({
  publish: jest.fn().mockReturnValue(true),
  ack: jest.fn(),
  nack: jest.fn(),
  assertQueue: jest.fn().mockResolvedValue({ queue: `${QUEUE}.dlq` }),
  bindQueue: jest.fn().mockResolvedValue({}),
});

const buildMessage = (retryCount?: number) =>
  ({
    content: Buffer.from(JSON.stringify({ signerId: 's1' })),
    fields: {
      exchange: 'docera.signatures',
      routingKey: 'document.signed',
      deliveryTag: 1,
      redelivered: false,
      consumerTag: 'ctag',
    },
    properties: {
      contentType: 'application/json',
      headers:
        retryCount === undefined ? {} : { [RETRY_COUNT_HEADER]: retryCount },
    },
  }) as any;

describe('retryThenDeadLetter', () => {
  const handler = retryThenDeadLetter(QUEUE);

  it('re-publishes a failed message to its own queue with a retry count', async () => {
    const channel = buildChannel();
    const msg = buildMessage();

    await handler(channel as any, msg, new Error('db timeout'));

    expect(channel.publish).toHaveBeenCalledWith(
      '',
      QUEUE,
      msg.content,
      expect.objectContaining({
        contentType: 'application/json',
        headers: { [RETRY_COUNT_HEADER]: 1 },
      }),
    );
    expect(channel.ack).toHaveBeenCalledWith(msg);
    expect(channel.nack).not.toHaveBeenCalled();
  });

  it('increments the retry count on each failure', async () => {
    const channel = buildChannel();

    await handler(channel as any, buildMessage(2), new Error('again'));

    expect(channel.publish.mock.calls[0][3].headers[RETRY_COUNT_HEADER]).toBe(
      3,
    );
  });

  it('moves the message to <queue>.dlq once retries are exhausted', async () => {
    const channel = buildChannel();
    const msg = buildMessage(MAX_DELIVERY_RETRIES);

    await handler(channel as any, msg, new Error('still broken'));

    expect(channel.assertQueue).toHaveBeenCalledWith(`${QUEUE}.dlq`, {
      durable: true,
    });
    expect(channel.bindQueue).toHaveBeenCalledWith(
      `${QUEUE}.dlq`,
      DEAD_LETTER_EXCHANGE,
      QUEUE,
    );
    expect(channel.publish).toHaveBeenCalledWith(
      DEAD_LETTER_EXCHANGE,
      QUEUE,
      msg.content,
      expect.objectContaining({
        headers: expect.objectContaining({
          'x-docera-error': 'still broken',
          'x-docera-original-exchange': 'docera.signatures',
          'x-docera-original-routing-key': 'document.signed',
        }),
      }),
    );
    expect(channel.ack).toHaveBeenCalledWith(msg);
  });

  it('never requeues, even when re-publishing fails', async () => {
    const channel = buildChannel();
    channel.publish.mockImplementation(() => {
      throw new Error('channel closed');
    });
    const msg = buildMessage();

    await handler(channel as any, msg, new Error('boom'));

    expect(channel.nack).toHaveBeenCalledWith(msg, false, false);
    expect(channel.ack).not.toHaveBeenCalled();
  });
});

describe('DoceraSubscribe wiring', () => {
  it('gives the document.signed consumer the retry/DLQ error handler', () => {
    const meta = Reflect.getMetadata(
      RABBIT_HANDLER,
      DocumentSignedConsumer.prototype.handleDocumentSigned,
    );

    expect(meta).toMatchObject({
      type: 'subscribe',
      exchange: 'docera.signatures',
      routingKey: 'document.signed',
      queue: QUEUE,
    });
    expect(typeof meta.errorHandler).toBe('function');
  });

  it('declares a DLQ bound to the dead-letter exchange for each consumer', () => {
    expect(deadLetterQueueConfigs()).toContainEqual({
      name: `${QUEUE}.dlq`,
      options: { durable: true },
      exchange: DEAD_LETTER_EXCHANGE,
      routingKey: QUEUE,
    });
  });
});
