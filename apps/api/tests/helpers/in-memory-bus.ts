import { AmqpConnection, RABBIT_HANDLER } from '@golevelup/nestjs-rabbitmq';
import { Type } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';

export type PublishedMessage = {
  exchange: string;
  routingKey: string;
  message: unknown;
};

type Route = {
  exchange: string;
  routingKey: string;
  queue: string;
  handle: (message: unknown) => Promise<unknown>;
};

/**
 * Stand-in for RabbitMQ in journey specs. Publishers keep using the real
 * PublishEventMessageUseCase; this fake AmqpConnection records each message
 * (JSON round-tripped, like the wire) and `deliverAll()` hands it to every
 * consumer whose `@DoceraSubscribe` exchange + routing key match, using the
 * decorator metadata the real broker binding uses. A message nobody consumes
 * is reported, so a renamed routing key fails the journey instead of being
 * silently dropped.
 *
 * Usage:
 *   const bus = new InMemoryBus();
 *   builder.overrideProvider(AmqpConnection).useValue(bus.connection)
 *   bus.subscribe(module, [ConsumerA, ConsumerB]);
 *   await bus.deliverAll();
 */
export class InMemoryBus {
  readonly published: PublishedMessage[] = [];
  readonly delivered: (PublishedMessage & { queue: string })[] = [];
  private pending: PublishedMessage[] = [];
  private routes: Route[] = [];

  readonly connection = {
    publish: async (exchange: string, routingKey: string, message: unknown) => {
      const entry = {
        exchange,
        routingKey,
        message: JSON.parse(JSON.stringify(message)),
      };
      this.published.push(entry);
      this.pending.push(entry);
      return true;
    },
  } as unknown as AmqpConnection;

  subscribe(module: TestingModule, consumers: Type<unknown>[]) {
    for (const consumerClass of consumers) {
      const instance = module.get(consumerClass);
      const proto = Object.getPrototypeOf(instance);
      for (const name of Object.getOwnPropertyNames(proto)) {
        const meta = Reflect.getMetadata(RABBIT_HANDLER, proto[name]);
        if (!meta) continue;
        this.routes.push({
          exchange: meta.exchange,
          routingKey: meta.routingKey,
          queue: meta.queue,
          handle: (message) => proto[name].call(instance, message),
        });
      }
    }
  }

  /**
   * Delivers pending messages (and the ones their handlers publish) until the
   * bus is idle. A handler that throws fails the call, like a message that
   * would end up retried / dead-lettered.
   */
  async deliverAll({ times = 1 }: { times?: number } = {}) {
    while (this.pending.length) {
      const entry = this.pending.shift()!;
      const routes = this.routes.filter(
        (r) =>
          r.exchange === entry.exchange && r.routingKey === entry.routingKey,
      );
      if (routes.length === 0) {
        throw new Error(
          `No subscribed consumer for ${entry.exchange} / ${entry.routingKey}`,
        );
      }
      for (const route of routes) {
        for (let i = 0; i < times; i++) {
          await route.handle(entry.message);
          this.delivered.push({ ...entry, queue: route.queue });
        }
      }
    }
  }

  routingKeys() {
    return this.published.map((p) => p.routingKey);
  }
}
