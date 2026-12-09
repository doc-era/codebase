import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Sequelize } from 'sequelize-typescript';

/**
 * Namespace (first key of the two-int advisory lock) for every lock taken
 * here, so they cannot collide with advisory locks taken elsewhere. Shows up
 * as `classid` in `pg_locks`.
 */
export const ADVISORY_LOCK_NAMESPACE = 0x0d0c;

export type ExclusiveOutcome<T> =
  | { acquired: true; result: T }
  | { acquired: false };

type PgClient = {
  query: (
    text: string,
    values?: unknown[],
  ) => Promise<{ rows: Record<string, unknown>[] }>;
};

/** Stable 32-bit signed key for a lock name (`objid` in `pg_locks`). */
export const advisoryLockKey = (name: string): number =>
  createHash('sha256').update(name).digest().readInt32BE(0);

/**
 * Cluster-wide mutual exclusion through Postgres session-level advisory
 * locks. Every API task (ECS) talks to the same database, so a lock taken
 * here is seen by all of them.
 *
 * The lock is taken on a connection checked out of the pool and kept for the
 * whole run, then released explicitly (on success and on error). If the
 * process dies, Postgres drops the session and the lock with it. The work
 * itself runs on other pool connections, as usual.
 */
@Injectable()
export class AdvisoryLockService {
  private readonly logger = new Logger(AdvisoryLockService.name);

  constructor(private readonly sequelize: Sequelize) {}

  /**
   * Runs `work` only if no other session holds the lock `name`. Never waits:
   * returns `{ acquired: false }` right away when the lock is taken.
   */
  async runExclusive<T>(
    name: string,
    work: () => Promise<T>,
  ): Promise<ExclusiveOutcome<T>> {
    const key = advisoryLockKey(name);
    const manager = this.sequelize.connectionManager;
    const connection = await manager.getConnection({ type: 'write' });
    const client = connection as unknown as PgClient;

    let locked = false;
    try {
      const { rows } = await client.query(
        'SELECT pg_try_advisory_lock($1::int, $2::int) AS locked',
        [ADVISORY_LOCK_NAMESPACE, key],
      );
      locked = rows[0]?.locked === true;
    } catch (error) {
      await this.discard(connection);
      throw error;
    }

    if (!locked) {
      manager.releaseConnection(connection);
      return { acquired: false };
    }

    try {
      return { acquired: true, result: await work() };
    } finally {
      await this.unlock(connection, client, name, key);
    }
  }

  private async unlock(
    connection: object,
    client: PgClient,
    name: string,
    key: number,
  ) {
    try {
      await client.query('SELECT pg_advisory_unlock($1::int, $2::int)', [
        ADVISORY_LOCK_NAMESPACE,
        key,
      ]);
      this.sequelize.connectionManager.releaseConnection(connection);
    } catch (error) {
      // Never hand a connection that may still hold the lock back to the
      // pool: closing it ends the session, which releases the lock.
      this.logger.error(
        `Could not release advisory lock "${name}", closing its connection: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      await this.discard(connection);
    }
  }

  private async discard(connection: object) {
    const manager = this.sequelize.connectionManager as unknown as {
      destroyConnection: (connection: object) => Promise<void>;
    };
    await manager.destroyConnection(connection).catch(() => undefined);
  }
}
