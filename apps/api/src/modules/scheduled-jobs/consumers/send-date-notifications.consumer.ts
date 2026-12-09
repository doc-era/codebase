import { Injectable, Logger } from '@nestjs/common';
import { DoceraSubscribe } from '../../events/docera-subscribe.decorator';
import { CRON_EXCHANGE } from '../../events/exchanges';
import { AdvisoryLockService } from '../../../shared/locks/advisory-lock.service';
import { ExclusiveJob } from '../../../shared/locks/exclusive-job.decorator';
import { SendDateNotificationsTask } from '../../organizations/modules/documents/tasks/send-date-notifications.task';

@Injectable()
export class SendDateNotificationsConsumer {
  private readonly logger = new Logger(SendDateNotificationsConsumer.name);

  constructor(
    private readonly sendDateNotificationsTask: SendDateNotificationsTask,
    readonly advisoryLock: AdvisoryLockService,
  ) {}

  @DoceraSubscribe({
    exchange: CRON_EXCHANGE,
    routingKey: 'cron.date-notifications.trigger',
    queue: 'cron.date-notifications',
  })
  @ExclusiveJob('cron.date-notifications')
  async handleSendDateNotifications(message: {
    triggeredAt: string;
    triggeredBy: string;
  }): Promise<void> {
    this.logger.log(
      `Starting send date notifications task triggered at ${message.triggeredAt} by ${message.triggeredBy}`,
    );

    try {
      await this.sendDateNotificationsTask.handleCron();
      this.logger.log('Send date notifications task completed successfully');
    } catch (error) {
      this.logger.error(
        `Send date notifications task failed: ${error.message}`,
        error.stack,
      );
      throw error; // Re-throw to trigger RabbitMQ retry
    }
  }
}
