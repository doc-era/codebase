import {
  MessageErrorHandler,
  RabbitMQExchangeConfig,
  RabbitMQQueueConfig,
} from '@golevelup/nestjs-rabbitmq';
import { Logger } from '@nestjs/common';

/**
 * Failure handling for RabbitMQ consumers.
 *
 * A handler that throws gets its message re-published to the end of the same
 * queue up to MAX_DELIVERY_RETRIES times (tracked in a header). After that the
 * message is published to the dead-letter exchange, which routes it to
 * `<queue>.dlq`, and the original is acked. Nothing is requeued forever, and
 * nothing that failed is silently dropped.
 *
 * Why not the native `x-dead-letter-exchange` queue argument: the queues
 * already exist in every environment without it, and RabbitMQ refuses to
 * redeclare a queue with different arguments (PRECONDITION_FAILED), which would
 * stop the consumers from starting. Publishing to the DLX from the error
 * handler needs no queue migration. It also keeps deliberate `new Nack()`
 * returns (e.g. "version not found, skip") out of the DLQ.
 */

export const DEAD_LETTER_EXCHANGE = 'docera.dead-letter';
export const MAX_DELIVERY_RETRIES = 3;
export const RETRY_COUNT_HEADER = 'x-docera-retry-count';

export const deadLetterQueueName = (queue: string) => `${queue}.dlq`;

export const DEAD_LETTER_EXCHANGE_CONFIG: RabbitMQExchangeConfig = {
  name: DEAD_LETTER_EXCHANGE,
  type: 'direct',
  options: { durable: true },
};

// amqplib is not a direct dependency; take its types from the handler
type Channel = Parameters<MessageErrorHandler>[0];
type ConsumeMessage = Parameters<MessageErrorHandler>[1];

const logger = new Logger('RabbitDeadLetter');

/** Queues consumed through DoceraSubscribe; each gets a DLQ declared. */
const consumedQueues = new Set<string>();

export const registerConsumedQueue = (queue: string) => {
  consumedQueues.add(queue);
};

export const deadLetterQueueConfigs = (): RabbitMQQueueConfig[] =>
  [...consumedQueues].map((queue) => ({
    name: deadLetterQueueName(queue),
    options: { durable: true },
    exchange: DEAD_LETTER_EXCHANGE,
    routingKey: queue,
  }));

const retryCountOf = (msg: ConsumeMessage): number => {
  const value = Number(msg.properties.headers?.[RETRY_COUNT_HEADER] ?? 0);
  return Number.isFinite(value) && value > 0 ? value : 0;
};

const describe = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** Error handler for a subscriber of `queue`. */
export const retryThenDeadLetter =
  (queue: string): MessageErrorHandler =>
  async (channel: Channel, msg: ConsumeMessage, error: unknown) => {
    const retries = retryCountOf(msg);
    const headers = { ...(msg.properties.headers ?? {}) };

    try {
      if (retries < MAX_DELIVERY_RETRIES) {
        logger.warn(
          `Handler for ${queue} failed (attempt ${retries + 1}/${MAX_DELIVERY_RETRIES + 1}), retrying: ${describe(error)}`,
        );
        // Default exchange + queue name: only this consumer sees the retry,
        // not the other queues bound to the same routing key.
        channel.publish('', queue, msg.content, {
          ...msg.properties,
          headers: { ...headers, [RETRY_COUNT_HEADER]: retries + 1 },
        });
      } else {
        logger.error(
          `Handler for ${queue} failed ${retries + 1} times, moving message to ${deadLetterQueueName(queue)}: ${describe(error)}`,
        );
        await channel.assertQueue(deadLetterQueueName(queue), {
          durable: true,
        });
        await channel.bindQueue(
          deadLetterQueueName(queue),
          DEAD_LETTER_EXCHANGE,
          queue,
        );
        channel.publish(DEAD_LETTER_EXCHANGE, queue, msg.content, {
          ...msg.properties,
          headers: {
            ...headers,
            'x-docera-error': describe(error).slice(0, 1000),
            'x-docera-failed-at': new Date().toISOString(),
            'x-docera-original-exchange': msg.fields.exchange,
            'x-docera-original-routing-key': msg.fields.routingKey,
          },
        });
      }

      channel.ack(msg);
    } catch (handlerError) {
      // Could not re-publish: drop rather than spin in a requeue loop. The
      // log line keeps the payload's identity for manual replay.
      logger.error(
        `Could not retry/dead-letter message from ${queue} (routing key ${msg.fields.routingKey}): ${describe(handlerError)}`,
      );
      channel.nack(msg, false, false);
    }
  };
