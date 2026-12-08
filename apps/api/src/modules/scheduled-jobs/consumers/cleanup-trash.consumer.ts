import { Injectable, Logger } from '@nestjs/common';
import { DoceraSubscribe } from '../../events/docera-subscribe.decorator';
import { CRON_EXCHANGE } from '../../events/exchanges';
import { CleanupTrashTask } from '../../organizations/modules/documents/tasks/cleanup-trash.task';

@Injectable()
export class CleanupTrashConsumer {
  private readonly logger = new Logger(CleanupTrashConsumer.name);

  constructor(private readonly cleanupTrashTask: CleanupTrashTask) {}

  @DoceraSubscribe({
    exchange: CRON_EXCHANGE,
    routingKey: 'cron.cleanup-trash.trigger',
    queue: 'cron.cleanup-trash',
  })
  async handleCleanupTrash(message: {
    triggeredAt: string;
    triggeredBy: string;
  }): Promise<void> {
    this.logger.log(
      `Starting cleanup trash task triggered at ${message.triggeredAt} by ${message.triggeredBy}`,
    );

    try {
      await this.cleanupTrashTask.handleCron();
      this.logger.log('Cleanup trash task completed successfully');
    } catch (error) {
      this.logger.error(
        `Cleanup trash task failed: ${error.message}`,
        error.stack,
      );
      throw error; // Re-throw to trigger RabbitMQ retry
    }
  }
}
