import { Injectable, Logger } from '@nestjs/common';
import { DoceraSubscribe } from '../../events/docera-subscribe.decorator';
import { CRON_EXCHANGE } from '../../events/exchanges';
import { AdvisoryLockService } from '../../../shared/locks/advisory-lock.service';
import { ExclusiveJob } from '../../../shared/locks/exclusive-job.decorator';
import { SendSignatureRemindersTask } from '../../organizations/modules/document-signer/tasks/send-signature-reminders.task';

@Injectable()
export class SendSignatureRemindersConsumer {
  private readonly logger = new Logger(SendSignatureRemindersConsumer.name);

  constructor(
    private readonly sendSignatureRemindersTask: SendSignatureRemindersTask,
    readonly advisoryLock: AdvisoryLockService,
  ) {}

  @DoceraSubscribe({
    exchange: CRON_EXCHANGE,
    routingKey: 'cron.signature-reminders.trigger',
    queue: 'cron.signature-reminders',
  })
  @ExclusiveJob('cron.signature-reminders')
  async handleSendSignatureReminders(message: {
    triggeredAt: string;
    triggeredBy: string;
  }): Promise<void> {
    this.logger.log(
      `Starting send signature reminders task triggered at ${message.triggeredAt} by ${message.triggeredBy}`,
    );

    try {
      await this.sendSignatureRemindersTask.handleCron();
      this.logger.log('Send signature reminders task completed successfully');
    } catch (error) {
      this.logger.error(
        `Send signature reminders task failed: ${error.message}`,
        error.stack,
      );
      throw error; // Re-throw to trigger RabbitMQ retry
    }
  }
}
