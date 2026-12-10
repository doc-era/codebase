import { Controller, Post, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiResponse, ApiHeader } from '@nestjs/swagger';
import { CronAuthGuard } from './guards/cron-auth.guard';
import { TriggerReportStoragePublisher } from './publishers/trigger-report-storage.publisher';
import { TriggerSendDateNotificationsPublisher } from './publishers/trigger-send-date-notifications.publisher';
import { TriggerCleanupTrashPublisher } from './publishers/trigger-cleanup-trash.publisher';
import { TriggerSendSignatureRemindersPublisher } from './publishers/trigger-send-signature-reminders.publisher';
import { TriggerSendCustomerTaskRemindersPublisher } from './publishers/trigger-send-customer-task-reminders.publisher';

@ApiTags('Scheduled Jobs')
@SkipThrottle()
@Controller('scheduled-jobs')
@UseGuards(CronAuthGuard)
@ApiHeader({
  name: 'x-cron-secret',
  description: 'Secret key for cron job authentication',
  required: true,
})
export class ScheduledJobsController {
  constructor(
    private readonly triggerReportStoragePublisher: TriggerReportStoragePublisher,
    private readonly triggerSendDateNotificationsPublisher: TriggerSendDateNotificationsPublisher,
    private readonly triggerCleanupTrashPublisher: TriggerCleanupTrashPublisher,
    private readonly triggerSendSignatureRemindersPublisher: TriggerSendSignatureRemindersPublisher,
    private readonly triggerSendCustomerTaskRemindersPublisher: TriggerSendCustomerTaskRemindersPublisher,
  ) {}

  @Post('report-storage')
  @ApiOperation({
    summary: 'Trigger report storage job',
    description:
      'Queues the report storage job to be executed asynchronously via RabbitMQ',
  })
  @ApiResponse({
    status: 200,
    description: 'Job successfully queued',
    schema: {
      example: {
        success: true,
        job: 'report-storage',
        queued: true,
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid or missing cron secret',
  })
  async triggerReportStorage() {
    await this.triggerReportStoragePublisher.execute({
      triggeredBy: 'eventbridge',
    });

    return {
      success: true,
      job: 'report-storage',
      queued: true,
    };
  }

  @Post('send-date-notifications')
  @ApiOperation({
    summary: 'Trigger send date notifications job',
    description:
      'Queues the send date notifications job to be executed asynchronously via RabbitMQ',
  })
  @ApiResponse({
    status: 200,
    description: 'Job successfully queued',
    schema: {
      example: {
        success: true,
        job: 'send-date-notifications',
        queued: true,
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid or missing cron secret',
  })
  async triggerSendDateNotifications() {
    await this.triggerSendDateNotificationsPublisher.execute({
      triggeredBy: 'eventbridge',
    });

    return {
      success: true,
      job: 'send-date-notifications',
      queued: true,
    };
  }

  @Post('cleanup-trash')
  @ApiOperation({
    summary: 'Trigger cleanup trash job',
    description:
      'Queues the cleanup trash job to be executed asynchronously via RabbitMQ',
  })
  @ApiResponse({
    status: 200,
    description: 'Job successfully queued',
    schema: {
      example: {
        success: true,
        job: 'cleanup-trash',
        queued: true,
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid or missing cron secret',
  })
  async triggerCleanupTrash() {
    await this.triggerCleanupTrashPublisher.execute({
      triggeredBy: 'eventbridge',
    });

    return {
      success: true,
      job: 'cleanup-trash',
      queued: true,
    };
  }

  @Post('send-signature-reminders')
  @ApiOperation({
    summary: 'Trigger send signature reminders job',
    description:
      'Queues the send signature reminders job to be executed asynchronously via RabbitMQ',
  })
  @ApiResponse({
    status: 200,
    description: 'Job successfully queued',
    schema: {
      example: {
        success: true,
        job: 'send-signature-reminders',
        queued: true,
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid or missing cron secret',
  })
  async triggerSendSignatureReminders() {
    await this.triggerSendSignatureRemindersPublisher.execute({
      triggeredBy: 'eventbridge',
    });

    return {
      success: true,
      job: 'send-signature-reminders',
      queued: true,
    };
  }

  @Post('send-customer-task-reminders')
  @ApiOperation({
    summary: 'Trigger send customer task reminders job',
    description:
      'Queues the send customer task reminders job to be executed asynchronously via RabbitMQ',
  })
  @ApiResponse({
    status: 200,
    description: 'Job successfully queued',
    schema: {
      example: {
        success: true,
        job: 'send-customer-task-reminders',
        queued: true,
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid or missing cron secret',
  })
  async triggerSendCustomerTaskReminders() {
    await this.triggerSendCustomerTaskRemindersPublisher.execute({
      triggeredBy: 'eventbridge',
    });

    return {
      success: true,
      job: 'send-customer-task-reminders',
      queued: true,
    };
  }
}
