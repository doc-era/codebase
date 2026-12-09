import { RABBIT_HANDLER } from '@golevelup/nestjs-rabbitmq';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { CRON_EXCHANGE, DOCERA_EXCHANGES } from './exchanges';
import { EXCLUSIVE_JOB_LOCK } from '../../shared/locks/exclusive-job.decorator';
import { AdvisoryLockService } from '../../shared/locks/advisory-lock.service';
import { PublishEventMessageUseCase } from './useCases/publish.useCase';

/**
 * Static sweep over every RabbitMQ consumer in src/. Each of these mistakes
 * makes background work silently stop in production, with no failing request
 * to notice it by:
 *  - a handler registered with plain @RabbitSubscribe (no retry/DLQ handler);
 *  - two handlers sharing a queue (messages get split between them);
 *  - a handler bound to an exchange that is never declared;
 *  - a handler whose routing key no publisher sends (typo / rename);
 *  - a consumer class not listed in any module's providers (never subscribed);
 *  - a scheduled job (cron exchange) not wrapped in @ExclusiveJob, so two
 *    API tasks could run it at the same time.
 */
const SRC = join(__dirname, '..', '..');

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
  });

const sourceFiles = walk(SRC);
const read = (path: string) => readFileSync(path, 'utf8');

type Handler = {
  file: string;
  className: string;
  method: string;
  exchange: string;
  routingKey: string;
  queue: string;
  hasErrorHandler: boolean;
  exclusiveJobLock?: string;
  injectsAdvisoryLock: boolean;
};

const collectHandlers = (): Handler[] => {
  const files = sourceFiles.filter((f) =>
    /@(DoceraSubscribe|RabbitSubscribe)\(/.test(read(f)),
  );
  const handlers: Handler[] = [];
  for (const file of files) {
    const exports = require(file);
    for (const exported of Object.values<any>(exports)) {
      if (typeof exported !== 'function' || !exported.prototype) continue;
      for (const method of Object.getOwnPropertyNames(exported.prototype)) {
        const fn = exported.prototype[method];
        const meta =
          typeof fn === 'function' && Reflect.getMetadata(RABBIT_HANDLER, fn);
        if (!meta) continue;
        handlers.push({
          file: relative(SRC, file),
          className: exported.name,
          method,
          exchange: meta.exchange,
          routingKey: meta.routingKey,
          queue: meta.queue,
          hasErrorHandler: typeof meta.errorHandler === 'function',
          exclusiveJobLock: Reflect.getMetadata(EXCLUSIVE_JOB_LOCK, fn),
          injectsAdvisoryLock: (
            Reflect.getMetadata('design:paramtypes', exported) ?? []
          ).includes(AdvisoryLockService),
        });
      }
    }
  }
  return handlers;
};

/** Runs every *.publisher.ts with a fake transport to see where it sends. */
const collectPublishedRoutes = async () => {
  const routes = new Set<string>();
  const capture = {
    execute: async ({ exchange, routingKey }) => {
      routes.add(`${exchange} ${routingKey}`);
    },
  } as PublishEventMessageUseCase<unknown>;

  for (const file of sourceFiles.filter((f) => f.endsWith('.publisher.ts'))) {
    const exports = require(file);
    for (const exported of Object.values<any>(exports)) {
      if (typeof exported?.prototype?.execute !== 'function') continue;
      const publisher = new exported(capture);
      await publisher.execute({});
    }
  }
  return routes;
};

describe('RabbitMQ consumer wiring', () => {
  const handlers = collectHandlers();

  it('finds the consumers', () => {
    expect(handlers.length).toBeGreaterThanOrEqual(20);
  });

  it('every handler uses DoceraSubscribe (bounded retries + DLQ)', () => {
    expect(
      handlers.filter((h) => !h.hasErrorHandler).map((h) => h.file),
    ).toEqual([]);
  });

  it('no two handlers share a queue', () => {
    const byQueue = new Map<string, string[]>();
    for (const h of handlers) {
      byQueue.set(h.queue, [
        ...(byQueue.get(h.queue) ?? []),
        `${h.className}.${h.method}`,
      ]);
    }
    expect(
      [...byQueue.entries()].filter(([, owners]) => owners.length > 1),
    ).toEqual([]);
  });

  it('every handler listens on a declared exchange', () => {
    const declared = DOCERA_EXCHANGES.map((e) => e.name);
    expect(
      handlers
        .filter((h) => !declared.includes(h.exchange))
        .map((h) => `${h.className}: ${h.exchange}`),
    ).toEqual([]);
  });

  it('every routing key a handler listens to is published by some publisher', async () => {
    const published = await collectPublishedRoutes();
    expect(
      handlers
        .filter((h) => !published.has(`${h.exchange} ${h.routingKey}`))
        .map((h) => `${h.className}: ${h.exchange} ${h.routingKey}`),
    ).toEqual([]);
  });

  describe('scheduled jobs', () => {
    const cronHandlers = handlers.filter((h) => h.exchange === CRON_EXCHANGE);

    it('finds the scheduled jobs', () => {
      expect(cronHandlers.length).toBeGreaterThanOrEqual(4);
    });

    it('every scheduled job runs under @ExclusiveJob (Postgres advisory lock)', () => {
      expect(
        cronHandlers
          .filter((h) => !h.exclusiveJobLock || !h.injectsAdvisoryLock)
          .map((h) => `${h.className}.${h.method}`),
      ).toEqual([]);
    });

    it('no two scheduled jobs share a lock', () => {
      const locks = cronHandlers.map((h) => h.exclusiveJobLock);
      expect(new Set(locks).size).toBe(locks.length);
    });
  });

  it('every consumer class is a provider of some module', () => {
    const moduleSources = sourceFiles
      .filter((f) => f.endsWith('.module.ts'))
      .map(read)
      .map((s) => s.slice(s.indexOf('providers:')));
    const unregistered = [...new Set(handlers.map((h) => h.className))].filter(
      (name) => !moduleSources.some((s) => new RegExp(`\\b${name}\\b`).test(s)),
    );
    expect(unregistered).toEqual([]);
  });
});
