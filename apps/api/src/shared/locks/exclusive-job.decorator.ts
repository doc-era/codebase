import { Logger } from '@nestjs/common';
import { AdvisoryLockService } from './advisory-lock.service';

/** Metadata key holding the lock name of an @ExclusiveJob method. */
export const EXCLUSIVE_JOB_LOCK = 'docera:exclusive-job-lock';

const logger = new Logger('ExclusiveJob');

/**
 * Runs the decorated method under a Postgres advisory lock named `lockName`,
 * so a scheduled job never runs twice at the same time: not on two API tasks
 * (EventBridge firing twice, a redelivered trigger) and not over a slow
 * previous run. A run that finds the lock taken logs and returns without
 * doing anything (the message is acked; the run in progress does the work).
 *
 * The class must inject `AdvisoryLockService` as `advisoryLock`. Every
 * handler on the cron exchange must use it (checked by consumer-wiring.spec).
 *
 * Order relative to other method decorators does not matter: the metadata
 * they set (e.g. @DoceraSubscribe's) is copied onto the wrapper.
 */
export const ExclusiveJob =
  (lockName: string): MethodDecorator =>
  (target, propertyKey, descriptor: PropertyDescriptor) => {
    const original = descriptor.value as (...args: unknown[]) => unknown;
    const className = target.constructor.name;

    const wrapper = async function (
      this: { advisoryLock?: AdvisoryLockService },
      ...args: unknown[]
    ) {
      const lock = this.advisoryLock;
      if (!(lock instanceof AdvisoryLockService)) {
        throw new Error(
          `${className} uses @ExclusiveJob but does not inject AdvisoryLockService as "advisoryLock"`,
        );
      }

      const outcome = await lock.runExclusive(lockName, async () =>
        original.apply(this, args),
      );
      if (!outcome.acquired) {
        logger.warn(
          `Skipped ${className}.${String(propertyKey)}: "${lockName}" is already running elsewhere`,
        );
        return undefined;
      }
      return outcome.result;
    };

    for (const key of Reflect.getMetadataKeys(original)) {
      Reflect.defineMetadata(key, Reflect.getMetadata(key, original), wrapper);
    }
    Reflect.defineMetadata(EXCLUSIVE_JOB_LOCK, lockName, wrapper);
    Object.defineProperty(wrapper, 'name', { value: original.name });

    descriptor.value = wrapper;
    return descriptor;
  };
