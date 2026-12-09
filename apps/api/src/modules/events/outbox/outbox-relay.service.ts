import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, QueryTypes, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import OutboxEvent from '../../../database/models/outbox-event.model';

/** How many due rows one relay pass claims (and holds locked while publishing). */
export const OUTBOX_BATCH_SIZE = 50;
/** A publish the broker has not confirmed by then counts as failed. */
export const OUTBOX_PUBLISH_TIMEOUT_MS = 10_000;
const MAX_BACKOFF_MS = 10 * 60_000;
/**
 * A new row is published right after commit by the process that wrote it;
 * the pollers leave it alone for this long, so they do not compete with that
 * publish. It only matters when the process died before publishing.
 */
export const OUTBOX_IMMEDIATE_GRACE_MS = 30_000;
const CLEANUP_CHUNK = 1000;

/** 2s, 4s, 8s, ... capped at 10 min. Failed rows are retried forever. */
export const outboxBackoffMs = (attempts: number): number =>
  Math.min(1000 * 2 ** Math.max(attempts, 1), MAX_BACKOFF_MS);

const describe = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Publishes rows of the transactional outbox to RabbitMQ.
 *
 * Every read that leads to a publish locks the rows with
 * `FOR UPDATE SKIP LOCKED`, so the immediate publish after commit and the
 * pollers on every API task never publish the same row at the same time.
 * Delivery is at-least-once: if the process dies after the broker confirmed
 * a message but before `published_at` is committed, the row is published
 * again. Consumers must tolerate duplicates (they also get the outbox row id
 * as the AMQP `messageId`).
 */
@Injectable()
export class OutboxRelayService {
  private readonly logger = new Logger(OutboxRelayService.name);

  constructor(
    @InjectModel(OutboxEvent)
    private readonly outboxModel: typeof OutboxEvent,
    private readonly sequelize: Sequelize,
    private readonly amqpConnection: AmqpConnection,
  ) {}

  /**
   * Publishes one row right away (called after the transaction that wrote it
   * committed). Never throws: on failure the row stays for the poller.
   * Returns whether this call published it.
   */
  async publishOne(id: string): Promise<boolean> {
    try {
      return await this.sequelize.transaction(async (transaction) => {
        const event = await this.outboxModel.findOne({
          where: { id, publishedAt: null },
          lock: transaction.LOCK.UPDATE,
          skipLocked: true,
          transaction,
        });
        // Already published, or a poller holds it right now
        if (!event) return false;
        return this.deliver(event, transaction);
      });
    } catch (error) {
      this.logger.error(
        `Could not publish outbox event ${id} right away; the relay will retry: ${describe(error)}`,
      );
      return false;
    }
  }

  /**
   * One poll: claims up to `limit` due rows, oldest first, and publishes them
   * in order. Stops at the first broker failure (the broker is most likely
   * down; the remaining rows are left for the next poll). Returns how many
   * rows were published.
   */
  async relayBatch(limit = OUTBOX_BATCH_SIZE): Promise<number> {
    return this.sequelize.transaction(async (transaction) => {
      const events = await this.outboxModel.findAll({
        where: { publishedAt: null, availableAt: { [Op.lte]: new Date() } },
        order: [
          ['createdAt', 'ASC'],
          ['id', 'ASC'],
        ],
        limit,
        lock: transaction.LOCK.UPDATE,
        skipLocked: true,
        transaction,
      });

      let published = 0;
      for (const event of events) {
        if (!(await this.deliver(event, transaction))) break;
        published++;
      }
      return published;
    });
  }

  /** Deletes rows published more than `retentionMs` ago. Returns the count. */
  async cleanup(retentionMs: number): Promise<number> {
    const cutoff = new Date(Date.now() - retentionMs);
    let total = 0;
    for (;;) {
      const deleted = await this.sequelize.query<{ id: string }>(
        `DELETE FROM outbox_events
          WHERE id IN (
            SELECT id FROM outbox_events
             WHERE published_at IS NOT NULL AND published_at < :cutoff
             LIMIT :chunk
          )
          RETURNING id`,
        {
          replacements: { cutoff, chunk: CLEANUP_CHUNK },
          type: QueryTypes.SELECT,
        },
      );
      total += deleted.length;
      if (deleted.length < CLEANUP_CHUNK) return total;
    }
  }

  private async deliver(
    event: OutboxEvent,
    transaction: Transaction,
  ): Promise<boolean> {
    const attempts = event.attempts + 1;
    try {
      // The default channel is a confirm channel: this resolves once the
      // broker has taken the message, and rejects after the timeout when it
      // cannot be reached (instead of buffering in memory forever).
      await this.amqpConnection.publish(
        event.exchange,
        event.routingKey,
        event.payload,
        {
          messageId: event.id,
          persistent: true,
          ...(event.headers ? { headers: event.headers } : {}),
          timeout: OUTBOX_PUBLISH_TIMEOUT_MS,
        } as Parameters<AmqpConnection['publish']>[3],
      );
    } catch (error) {
      const delay = outboxBackoffMs(attempts);
      this.logger.warn(
        `Publishing outbox event ${event.id} (${event.routingKey}) failed (attempt ${attempts}), retrying in ${delay / 1000}s: ${describe(error)}`,
      );
      await event.update(
        {
          attempts,
          lastError: describe(error).slice(0, 2000),
          availableAt: new Date(Date.now() + delay),
        },
        { transaction },
      );
      return false;
    }

    await event.update(
      { attempts, publishedAt: new Date(), lastError: null },
      { transaction },
    );
    return true;
  }
}
