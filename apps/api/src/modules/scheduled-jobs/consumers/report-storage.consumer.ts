import { Injectable, Logger } from '@nestjs/common';
import { DoceraSubscribe } from '../../events/docera-subscribe.decorator';
import { CRON_EXCHANGE } from '../../events/exchanges';
import { AdvisoryLockService } from '../../../shared/locks/advisory-lock.service';
import { ExclusiveJob } from '../../../shared/locks/exclusive-job.decorator';
import { ReportStorageJob } from '../../storage/jobs/report-storage.job';

@Injectable()
export class ReportStorageConsumer {
  private readonly logger = new Logger(ReportStorageConsumer.name);

  constructor(
    private readonly reportStorageJob: ReportStorageJob,
    readonly advisoryLock: AdvisoryLockService,
  ) {}

  @DoceraSubscribe({
    exchange: CRON_EXCHANGE,
    routingKey: 'cron.report-storage.trigger',
    queue: 'cron.report-storage',
  })
  @ExclusiveJob('cron.report-storage')
  async handleReportStorage(message: {
    triggeredAt: string;
    triggeredBy: string;
  }): Promise<void> {
    this.logger.log(
      `Starting report storage job triggered at ${message.triggeredAt} by ${message.triggeredBy}`,
    );

    try {
      await this.reportStorageJob.handleDailyStorageReport();
      this.logger.log('Report storage job completed successfully');
    } catch (error) {
      this.logger.error(
        `Report storage job failed: ${error.message}`,
        error.stack,
      );
      throw error; // Re-throw to trigger RabbitMQ retry
    }
  }
}
