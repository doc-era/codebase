import { TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { QueryTypes } from 'sequelize';
import { createTestModule } from '../../../tests/utils/createTestModule';
import {
  ADVISORY_LOCK_NAMESPACE,
  AdvisoryLockService,
  advisoryLockKey,
} from './advisory-lock.service';

/** Resolves when `release()` is called; lets a test hold a job "running". */
const gate = () => {
  let release!: () => void;
  const opened = new Promise<void>((resolve) => (release = resolve));
  return { opened, release };
};

describe('AdvisoryLockService (real Postgres)', () => {
  let module: TestingModule;
  let locks: AdvisoryLockService;
  let sequelize: Sequelize;

  const holders = async (name: string) =>
    sequelize.query<{ pid: number }>(
      `SELECT pid FROM pg_locks
        WHERE locktype = 'advisory' AND classid = :ns AND objid = :key AND granted`,
      {
        // objid is an oid (unsigned); the lock key is a signed int4
        replacements: {
          ns: ADVISORY_LOCK_NAMESPACE,
          key: advisoryLockKey(name) >>> 0,
        },
        type: QueryTypes.SELECT,
      },
    );

  beforeAll(async () => {
    module = await createTestModule();
    locks = module.get(AdvisoryLockService);
    sequelize = module.get(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  it('runs the work and releases the lock afterwards', async () => {
    const outcome = await locks.runExclusive('spec.simple', async () => 42);

    expect(outcome).toEqual({ acquired: true, result: 42 });
    expect(await holders('spec.simple')).toEqual([]);
  });

  it('two concurrent runs of the same job: exactly one executes', async () => {
    const { opened, release } = gate();
    let executions = 0;
    const work = async () => {
      executions++;
      await opened;
      return 'done';
    };

    const first = locks.runExclusive('spec.concurrent', work);
    // Wait until the first run holds the lock
    while ((await holders('spec.concurrent')).length === 0) {
      await new Promise((r) => setTimeout(r, 5));
    }
    const second = await locks.runExclusive('spec.concurrent', work);
    release();

    expect(second).toEqual({ acquired: false });
    expect(await first).toEqual({ acquired: true, result: 'done' });
    expect(executions).toBe(1);
  });

  it('many simultaneous runs: exactly one executes', async () => {
    let executions = 0;
    const work = async () => {
      executions++;
      await new Promise((r) => setTimeout(r, 100));
    };

    const outcomes = await Promise.all(
      Array.from({ length: 4 }, () =>
        locks.runExclusive('spec.stampede', work),
      ),
    );

    expect(outcomes.filter((o) => o.acquired)).toHaveLength(1);
    expect(executions).toBe(1);
  });

  it('different jobs do not block each other', async () => {
    const { opened, release } = gate();
    const slow = locks.runExclusive('spec.job-a', () => opened);
    while ((await holders('spec.job-a')).length === 0) {
      await new Promise((r) => setTimeout(r, 5));
    }

    const other = await locks.runExclusive('spec.job-b', async () => 'b');
    release();
    await slow;

    expect(other).toEqual({ acquired: true, result: 'b' });
  });

  it('releases the lock when the work throws, and rethrows', async () => {
    await expect(
      locks.runExclusive('spec.failing', async () => {
        throw new Error('job failed');
      }),
    ).rejects.toThrow('job failed');

    expect(await holders('spec.failing')).toEqual([]);
    expect(
      await locks.runExclusive('spec.failing', async () => 'next run'),
    ).toEqual({ acquired: true, result: 'next run' });
  });

  it('the lock dies with its connection (crashed process)', async () => {
    const { opened, release } = gate();
    const running = locks.runExclusive('spec.crash', () => opened);
    let held: { pid: number }[] = [];
    while (held.length === 0) {
      held = await holders('spec.crash');
    }

    // What Postgres does when the holding process dies: the session ends
    await sequelize.query('SELECT pg_terminate_backend(:pid)', {
      replacements: { pid: held[0].pid },
    });
    while ((await holders('spec.crash')).length > 0) {
      await new Promise((r) => setTimeout(r, 5));
    }

    expect(
      await locks.runExclusive('spec.crash', async () => 'took over'),
    ).toEqual({ acquired: true, result: 'took over' });

    // The orphaned run finishes; its broken connection is discarded, not
    // returned to the pool, and the result is still reported.
    release();
    await expect(running).resolves.toEqual({
      acquired: true,
      result: undefined,
    });
    expect(await sequelize.query('SELECT 1')).toBeDefined();
  });
});
