import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ScheduledJobsController } from './scheduled-jobs.controller';
import { CronAuthGuard } from './guards/cron-auth.guard';

// Publishers
import { TriggerReportStoragePublisher } from './publishers/trigger-report-storage.publisher';
import { TriggerSendDateNotificationsPublisher } from './publishers/trigger-send-date-notifications.publisher';
import { TriggerCleanupTrashPublisher } from './publishers/trigger-cleanup-trash.publisher';

// Consumers
import { ReportStorageConsumer } from './consumers/report-storage.consumer';
import { SendDateNotificationsConsumer } from './consumers/send-date-notifications.consumer';
import { CleanupTrashConsumer } from './consumers/cleanup-trash.consumer';

// Jobs and Tasks from other modules
import { SendDateNotificationsTask } from '../organizations/modules/documents/tasks/send-date-notifications.task';
import { CleanupTrashTask } from '../organizations/modules/documents/tasks/cleanup-trash.task';

// Import required modules
import { StorageModule } from '../storage/storage.module';
import { EmailModule } from '../email/email.module';

// Use Cases
import { GetMembersWithDocumentAccessUseCase } from '../organizations/modules/documents/useCases/get-members-with-document-access.useCase';
import { CheckDocumentAccessUseCase } from '../organizations/modules/documents/useCases/check-document-access.useCase';
import { PermanentDeleteUseCase } from '../organizations/modules/documents/useCases/trash/permanent-delete.useCase';

// Models needed by the tasks
import DocumentDate from '../../database/models/document-date.model';
import DocumentDateNotification from '../../database/models/document-date-notification.model';
import DocumentDateNotificationSent from '../../database/models/document-date-notification-sent.model';
import Document from '../../database/models/document.model';
import User from '../../database/models/user.model';
import DocumentFolder from '../../database/models/document-folder.model';
import DocumentVersion from '../../database/models/document-version.model';
import Organization from '../../database/models/organization.model';
import OrganizationMember from '../../database/models/organization-member.model';
import StorageFile from '../../database/models/storage-file.model';

@Module({
  imports: [
    StorageModule,
    EmailModule,
    SequelizeModule.forFeature([
      DocumentDate,
      DocumentDateNotification,
      DocumentDateNotificationSent,
      Document,
      DocumentFolder,
      DocumentVersion,
      User,
      Organization,
      OrganizationMember,
      StorageFile,
    ]),
  ],
  controllers: [ScheduledJobsController],
  providers: [
    // Guard
    CronAuthGuard,

    // Publishers
    TriggerReportStoragePublisher,
    TriggerSendDateNotificationsPublisher,
    TriggerCleanupTrashPublisher,

    // Consumers
    ReportStorageConsumer,
    SendDateNotificationsConsumer,
    CleanupTrashConsumer,

    // Jobs/Tasks
    SendDateNotificationsTask,
    CleanupTrashTask,

    // Use Cases
    GetMembersWithDocumentAccessUseCase,
    CheckDocumentAccessUseCase,
    PermanentDeleteUseCase,
  ],
  exports: [],
})
export class ScheduledJobsModule {}
