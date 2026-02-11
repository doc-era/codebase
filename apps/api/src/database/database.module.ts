import { Module, OnModuleDestroy } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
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
import DocumentComment from './models/document-comment.model';
import OrganizationRole from './models/organization-role.model';
import OrganizationMemberRole from './models/organization-member-role.model';
import ApprovalPolicy from './models/approval-policy.model';
import ApprovalPolicyStep from './models/approval-policy-step.model';
import ApprovalWorkflowStep from './models/approval-workflow-step.model';
import ApprovalWorkflow from './models/approval-workflow.model';
import ApprovalAction from './models/approval-action.model';
import { Sequelize } from 'sequelize-typescript';
import { DocumentType } from './models/document-type.model';
import { DocumentDocumentType } from './models/document-document-type.model';
import ApprovalPolicyDocumentType from './models/approval-policy-document-type.model';
import AuditLog from './models/audit-log.model';
import SecurityAlert from './models/security-alert.model';
import Signature from './models/signature.model';
import SignatureRequest from './models/signature-request.model';
import SignatureRequestSigner from './models/signature-request-signer.model';
import SignedDocumentVersion from './models/signed-document-version.model';
import UserCertificate from './models/user-certificate.model';
import SignatureAccessCode from './models/signature-access-code.model';
import DocumentVersionExistingSignature from './models/document-version-existing-signature.model';
import SignatureRequestDecryptedFile from './models/signature-request-decrypted-file.model';
import DocumentDateNotificationSent from './models/document-date-notification-sent.model';
import SignatureBatch from './models/signature-batch.model';
import BiometricVerification from './models/biometric-verification.model';
import SignatureReminderSent from './models/signature-reminder-sent.model';
import SignatureImage from './models/signature-image.model';
import OrganizationMemberSignatureImage from './models/organization-member-signature-image.model';
import Customer from './models/customer.model';
import CustomerField from './models/customer-field.model';
import CustomerDocument from './models/customer-document.model';
import ServiceFlowStepDependency from './models/service-flow-step-dependency.model';
import ServiceFlowStepDocument from './models/service-flow-step-document.model';
import ServiceFlowStep from './models/service-flow-step.model';
import ServiceFlow from './models/service-flow.model';
import CustomerServiceFlow from './models/customer-service-flow.model';
import CustomerServiceFlowStep from './models/customer-service-flow-step.model';
import CustomerServiceFlowStepDocument from './models/customer-service-flow-step-document.model';
import CustomerServiceFlowFinancialEntry from './models/customer-service-flow-financial-entry.model';

@Module({
  imports: [
    SequelizeModule.forRootAsync({
      imports: [],
      useFactory: () => {
        const isDevelopment = process.env.NODE_ENV === 'development';
        const isTest = process.env.NODE_ENV === 'test';

        return {
          ...{
            dialect: 'postgres',
            host: process.env.DATABASE_HOST,
            port: +process.env.DATABASE_PORT!,
            username: process.env.DATABASE_USERNAME,
            password: process.env.DATABASE_PASSWORD,
            database: process.env.DATABASE_NAME,
            benchmark: true,
            logging:
              process.env.DATABASE_LOGGING === 'true'
                ? (sql: string, timing?: number) => {
                    console.log(sql, [timing, 'ms'].join(' '));
                  }
                : false,
            ...(isDevelopment || isTest
              ? {}
              : {
                  dialectOptions: {
                    ssl: {
                      require: true,
                      rejectUnauthorized: false, // Accept RDS self-signed certificates
                    },
                  },
                }),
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
            DocumentComment,
            OrganizationRole,
            OrganizationMemberRole,
            ApprovalPolicy,
            ApprovalPolicyStep,
            ApprovalWorkflow,
            ApprovalWorkflowStep,
            ApprovalAction,
            DocumentType,
            DocumentDocumentType,
            ApprovalPolicyDocumentType,
            AuditLog,
            SecurityAlert,
            Signature,
            SignatureRequest,
            SignatureRequestSigner,
            SignedDocumentVersion,
            UserCertificate,
            SignatureAccessCode,
            DocumentVersionExistingSignature,
            SignatureRequestDecryptedFile,
            DocumentDateNotificationSent,
            SignatureBatch,
            BiometricVerification,
            SignatureReminderSent,
            SignatureImage,
            OrganizationMemberSignatureImage,
            Customer,
            CustomerField,
            CustomerDocument,
            ServiceFlowStepDependency,
            ServiceFlowStepDocument,
            ServiceFlowStep,
            ServiceFlow,
            CustomerServiceFlow,
            CustomerServiceFlowStep,
            CustomerServiceFlowStepDocument,
            CustomerServiceFlowFinancialEntry,
          ],
          synchronize: true,
        };
      },
      inject: [],
    }),
  ],
})
export class DatabaseModule implements OnModuleDestroy {
  constructor(private readonly sequelize: Sequelize) {}

  async onModuleDestroy() {
    await this.sequelize.close();
  }
}
