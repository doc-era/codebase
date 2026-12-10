import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ScheduledJobsController } from './scheduled-jobs.controller';
import { CronAuthGuard } from './guards/cron-auth.guard';

// Publishers
import { TriggerReportStoragePublisher } from './publishers/trigger-report-storage.publisher';
import { TriggerSendDateNotificationsPublisher } from './publishers/trigger-send-date-notifications.publisher';
import { TriggerCleanupTrashPublisher } from './publishers/trigger-cleanup-trash.publisher';
import { TriggerSendSignatureRemindersPublisher } from './publishers/trigger-send-signature-reminders.publisher';
import { TriggerSendCustomerTaskRemindersPublisher } from './publishers/trigger-send-customer-task-reminders.publisher';

// Consumers
import { ReportStorageConsumer } from './consumers/report-storage.consumer';
import { SendDateNotificationsConsumer } from './consumers/send-date-notifications.consumer';
import { CleanupTrashConsumer } from './consumers/cleanup-trash.consumer';
import { SendSignatureRemindersConsumer } from './consumers/send-signature-reminders.consumer';
import { SendCustomerTaskRemindersConsumer } from './consumers/send-customer-task-reminders.consumer';

// Jobs and Tasks from other modules
import { SendDateNotificationsTask } from '../organizations/modules/documents/tasks/send-date-notifications.task';
import { CleanupTrashTask } from '../organizations/modules/documents/tasks/cleanup-trash.task';
import { SendSignatureRemindersTask } from '../organizations/modules/document-signer/tasks/send-signature-reminders.task';
import { SendCustomerTaskRemindersTask } from '../organizations/modules/customers/tasks/send-customer-task-reminders.task';

// Import required modules
import { StorageModule } from '../storage/storage.module';
import { EmailModule } from '../email/email.module';

// Use Cases
import { GetMembersWithDocumentAccessUseCase } from '../organizations/modules/documents/useCases/get-members-with-document-access.useCase';
import { CheckDocumentAccessUseCase } from '../organizations/modules/documents/useCases/check-document-access.useCase';
import { CheckCustomerProductActiveUseCase } from '../organizations/modules/customers/useCases/check-customer-product-active.useCase';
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
import { SignatureRequest } from '../../database/models/signature-request.model';
import { SignatureRequestSigner } from '../../database/models/signature-request-signer.model';
import { SignatureReminderSent } from '../../database/models/signature-reminder-sent.model';
import Subscription from '../../database/models/subscription.model';
import Product from '../../database/models/product.model';
import Customer from '../../database/models/customer.model';
import CustomerAccount from '../../database/models/customer-account.model';
import CustomerSettings from '../../database/models/customer-settings.model';
import CustomerTask from '../../database/models/customer-task.model';
import CustomerTaskReminderSent from '../../database/models/customer-task-reminder-sent.model';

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
      SignatureRequest,
      SignatureRequestSigner,
      SignatureReminderSent,
      Customer,
      CustomerAccount,
      CustomerSettings,
      CustomerTask,
      CustomerTaskReminderSent,
      Subscription,
      Product,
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
    TriggerSendSignatureRemindersPublisher,
    TriggerSendCustomerTaskRemindersPublisher,

    // Consumers
    ReportStorageConsumer,
    SendDateNotificationsConsumer,
    CleanupTrashConsumer,
    SendSignatureRemindersConsumer,
    SendCustomerTaskRemindersConsumer,

    // Jobs/Tasks
    SendDateNotificationsTask,
    CleanupTrashTask,
    SendSignatureRemindersTask,
    SendCustomerTaskRemindersTask,

    // Use Cases
    GetMembersWithDocumentAccessUseCase,
    CheckDocumentAccessUseCase,
    PermanentDeleteUseCase,
    CheckCustomerProductActiveUseCase,
  ],
  exports: [],
})
export class ScheduledJobsModule {}
