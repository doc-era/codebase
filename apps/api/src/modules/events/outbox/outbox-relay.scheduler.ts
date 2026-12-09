import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AdvisoryLockService } from '../../../shared/locks/advisory-lock.service';
import { OUTBOX_BATCH_SIZE, OutboxRelayService } from './outbox-relay.service';

const DEFAULT_POLL_INTERVAL_MS = 5_000;
const CLEANUP_EVERY_MS = 60 * 60_000;
const DEFAULT_RETENTION_DAYS = 7;
/** Batches per tick at most, so one tick cannot run unbounded. */
const MAX_BATCHES_PER_TICK = 20;

/**
 * Runs the outbox relay on every API task: every OUTBOX_RELAY_INTERVAL_MS it
 * publishes due rows (rows whose immediate publish after commit failed, or
 * whose process died before it ran). Every hour one task (advisory lock)
 * deletes published rows older than OUTBOX_RETENTION_DAYS.
 *
 * Off when RabbitMQ is not configured, or with OUTBOX_RELAY_ENABLED=false.
 */
@Injectable()
export class OutboxRelayScheduler
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(OutboxRelayScheduler.name);
  private timer?: NodeJS.Timeout;
  private tickInProgress?: Promise<void>;
  private lastCleanupAt = 0;

  constructor(
    private readonly relay: OutboxRelayService,
    private readonly configService: ConfigService,
    private readonly advisoryLock: AdvisoryLockService,
  ) {}

  onApplicationBootstrap() {
    const rabbitConfigured =
      !!this.configService.get<string>('RABBITMQ_URI') &&
      this.configService.get<string>('SKIP_RABBIT_MQ_CONNECTION') !== 'true';
    const enabled =
      this.configService.get<string>('OUTBOX_RELAY_ENABLED') !== 'false';
    if (!rabbitConfigured || !enabled) {
      this.logger.log('Outbox relay disabled');
      return;
    }

    const interval =
      Number(this.configService.get<string>('OUTBOX_RELAY_INTERVAL_MS')) ||
      DEFAULT_POLL_INTERVAL_MS;
    this.timer = setInterval(() => void this.tick(), interval);
    this.timer.unref();
    this.logger.log(`Outbox relay polling every ${interval}ms`);
  }

  async onApplicationShutdown() {
    clearInterval(this.timer);
    await this.tickInProgress;
  }

  /** One poll; overlapping calls are skipped. */
  async tick(): Promise<void> {
    if (this.tickInProgress) return;
    this.tickInProgress = this.runTick().finally(() => {
      this.tickInProgress = undefined;
    });
    return this.tickInProgress;
  }

  private async runTick() {
    try {
      for (let i = 0; i < MAX_BATCHES_PER_TICK; i++) {
        const published = await this.relay.relayBatch(OUTBOX_BATCH_SIZE);
        if (published > 0) {
          this.logger.log(`Outbox relay published ${published} event(s)`);
        }
        if (published < OUTBOX_BATCH_SIZE) break;
      }

      if (Date.now() - this.lastCleanupAt >= CLEANUP_EVERY_MS) {
        this.lastCleanupAt = Date.now();
        await this.advisoryLock.runExclusive('outbox.cleanup', async () => {
          const days =
            Number(this.configService.get<string>('OUTBOX_RETENTION_DAYS')) ||
            DEFAULT_RETENTION_DAYS;
          const deleted = await this.relay.cleanup(days * 24 * 60 * 60_000);
          if (deleted > 0) {
            this.logger.log(`Deleted ${deleted} published outbox event(s)`);
          }
        });
      }
    } catch (error) {
      this.logger.error(
        `Outbox relay tick failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
