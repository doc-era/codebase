import { Injectable, Logger } from '@nestjs/common';
import { ReportAllStorageUseCase } from '../useCases/report-all-storage.useCase';

@Injectable()
export class ReportStorageJob {
  private readonly logger = new Logger(ReportStorageJob.name);

  constructor(
    private readonly reportAllStorageUseCase: ReportAllStorageUseCase,
  ) {}

  // Run daily at 2 AM
  // NOTE: Cron decorator removed - now triggered via EventBridge + RabbitMQ
  // See ScheduledJobsModule for the new implementation
  // @Cron(CronExpression.EVERY_DAY_AT_2AM, {
  //   name: 'reportStorage',
  //   timeZone: 'UTC',
  // })
  async handleDailyStorageReport() {
    this.logger.log('Starting daily storage reporting job');

    try {
      const result = await this.reportAllStorageUseCase.execute();

      this.logger.log(
        `Daily storage reporting completed successfully: ${result.successCount}/${result.totalProcessed} succeeded`,
      );

      if (result.errorCount > 0) {
        this.logger.warn(
          `${result.errorCount} organizations failed to report storage`,
        );
        result.errors.forEach((err) => {
          this.logger.warn(`Organization ${err.organizationId}: ${err.error}`);
        });
      }
    } catch (error) {
      this.logger.error(
        `Daily storage reporting job failed: ${error}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
