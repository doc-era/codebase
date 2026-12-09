import { Injectable } from '@nestjs/common';
import {
  AdvisoryLockService,
  ExclusiveOutcome,
} from '../../src/shared/locks/advisory-lock.service';

/**
 * Real advisory locks, but named per jest worker. Jest workers share one
 * test database, so two spec files running the same cron consumer at once
 * (e.g. cron-consumers.spec and cleanup-trash.task.spec) would otherwise
 * take the same lock and one of them would skip its run. Use with
 * `.overrideProvider(AdvisoryLockService).useClass(WorkerScopedAdvisoryLockService)`.
 */
@Injectable()
export class WorkerScopedAdvisoryLockService extends AdvisoryLockService {
  runExclusive<T>(
    name: string,
    work: () => Promise<T>,
  ): Promise<ExclusiveOutcome<T>> {
    return super.runExclusive(
      `${name}@jest-${process.env.JEST_WORKER_ID ?? '0'}`,
      work,
    );
  }
}
