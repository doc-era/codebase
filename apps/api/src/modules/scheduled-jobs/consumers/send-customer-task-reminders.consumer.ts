import { Injectable, Logger } from '@nestjs/common';
import { DoceraSubscribe } from '../../events/docera-subscribe.decorator';
import { CRON_EXCHANGE } from '../../events/exchanges';
import { AdvisoryLockService } from '../../../shared/locks/advisory-lock.service';
import { ExclusiveJob } from '../../../shared/locks/exclusive-job.decorator';
import { SendCustomerTaskRemindersTask } from '../../organizations/modules/customers/tasks/send-customer-task-reminders.task';

@Injectable()
export class SendCustomerTaskRemindersConsumer {
  private readonly logger = new Logger(SendCustomerTaskRemindersConsumer.name);

  constructor(
    private readonly sendCustomerTaskRemindersTask: SendCustomerTaskRemindersTask,
    readonly advisoryLock: AdvisoryLockService,
  ) {}

  @DoceraSubscribe({
    exchange: CRON_EXCHANGE,
    routingKey: 'cron.customer-task-reminders.trigger',
    queue: 'cron.customer-task-reminders',
  })
  @ExclusiveJob('cron.customer-task-reminders')
  async handleSendCustomerTaskReminders(message: {
    triggeredAt: string;
    triggeredBy: string;
  }): Promise<void> {
    this.logger.log(
      `Starting customer task reminders task triggered at ${message.triggeredAt} by ${message.triggeredBy}`,
    );

    try {
      await this.sendCustomerTaskRemindersTask.handleCron();
      this.logger.log('Customer task reminders task completed successfully');
    } catch (error) {
      this.logger.error(
        `Customer task reminders task failed: ${error.message}`,
        error.stack,
      );
      throw error; // Re-throw to trigger RabbitMQ retry
    }
  }
}
