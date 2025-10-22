import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ConfigModule } from '@nestjs/config';
import User from './models/user.model';
import Admin from './models/admin.model';
import { AdminPermission } from './models/admin-permission.model';
import { AdminPermissionSet } from './models/admin-permission-set.model';
import { AdminAdminPermissionSet } from './models/admin-admin-permission-set.model';
import { AdminPermissionSetPermission } from './models/admin-permission-set-permission.model';
import { ScheduledTask } from './models/scheduled-task.model';
import { TaskWorker } from './models/task-worker.model';
import { TaskExecutionLog } from './models/task-execution-log.model';
import { StorageFile } from './models/storage-file.model';
import Organization from './models/organization.model';
import OrganizationMember from './models/organization-member.model';
import OrganizationPermission from './models/organization-permission.model';
import OrganizationPermissionSet from './models/organization-permission-set.model';
import OrganizationMemberPermissionSet from './models/organization-member-permission-set.model';
import OrganizationPermissionSetPermission from './models/organization-permission-set-permission.model';
import OrganizationInvitation from './models/organization-invitation.model';
import OrganizationDepartment from './models/organization-department.model';
import OrganizationMemberDepartment from './models/organization-member-department.model';
import DocumentFolder from './models/document-folder.model';
import DocumentFolderDepartment from './models/document-folder-department.model';
import Document from './models/document.model';
import DocumentDepartment from './models/document-department.model';
import DocumentVersion from './models/document-version.model';
import { ConfigService } from '../shared/config/config.service';
import DocumentDate from './models/document-date.model';
import DocumentDateNotification from './models/document-date-notification.model';
import Product from './models/product.model';
import Subscription from './models/subscription.model';
import SubscriptionProduct from './models/subscription-product.model';
import Payment from './models/payment.model';
import DocumentContent from './models/document-content.model';
import OcrUsageRecord from './models/ocr-usage-record.model';
import Notification from './models/notification.model';
import SuggestedDocumentDate from './models/suggested-document-date.model';

@Module({
  imports: [
    SequelizeModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const config = configService.sequelizeOrmConfig;

        return {
          ...{
            ...config,
            logging: config.logging
              ? (sql: string, timing?: number) => {
                  console.log(sql, [timing, 'ms'].join(' '));
                }
              : false,
            benchmark: true,
          },
          models: [
            User,
            Admin,
            AdminPermission,
            AdminPermissionSet,
            AdminAdminPermissionSet,
            AdminPermissionSetPermission,
            ScheduledTask,
            TaskWorker,
            TaskExecutionLog,
            StorageFile,
            Organization,
            OrganizationMember,
            OrganizationPermission,
            OrganizationPermissionSet,
            OrganizationMemberPermissionSet,
            OrganizationPermissionSetPermission,
            OrganizationInvitation,
            OrganizationDepartment,
            OrganizationMemberDepartment,
            DocumentFolder,
            DocumentFolderDepartment,
            Document,
            DocumentDepartment,
            DocumentVersion,
            DocumentDate,
            DocumentDateNotification,
            Product,
            Subscription,
            SubscriptionProduct,
            Payment,
            DocumentContent,
            OcrUsageRecord,
            Notification,
            SuggestedDocumentDate,
          ],
          synchronize: false, // We use migrations
        };
      },
      inject: [ConfigService],
    }),
  ],
})
export class DatabaseModule {}
