import {
  MessageHandlerOptions,
  RabbitSubscribe,
} from '@golevelup/nestjs-rabbitmq';
import { registerConsumedQueue, retryThenDeadLetter } from './dead-letter';

type DoceraSubscribeOptions = Omit<
  MessageHandlerOptions,
  'errorHandler' | 'errorBehavior' | 'queue'
> & {
  /** Durable queue name; also names its dead-letter queue `<queue>.dlq`. */
  queue: string;
};

/**
 * `@RabbitSubscribe` with bounded retries and a dead-letter queue: a handler
 * that throws is retried a few times, then its message lands in
 * `<queue>.dlq` instead of being requeued forever. See ./dead-letter.ts.
 */
export const DoceraSubscribe = (options: DoceraSubscribeOptions) => {
  registerConsumedQueue(options.queue);

  return RabbitSubscribe({
    ...options,
    errorHandler: retryThenDeadLetter(options.queue),
  });
};
