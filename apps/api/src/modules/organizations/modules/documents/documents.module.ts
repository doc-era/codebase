import { Module, forwardRef } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';

// Modules
import { StorageModule } from '../../../storage/storage.module';
import { DocumentIntelligenceModule } from '../document-intelligence/document-intelligence.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DocumentSignerModule } from '../document-signer/document-signer.module';
import { EmailModule } from '../../../email/email.module';

// Models
import Document from '../../../../database/models/document.model';
import DocumentFolder from '../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../database/models/document-version.model';
import DocumentDate from '../../../../database/models/document-date.model';
import DocumentDateNotification from '../../../../database/models/document-date-notification.model';
import DocumentDateNotificationSent from '../../../../database/models/document-date-notification-sent.model';
import DocumentDepartment from '../../../../database/models/document-department.model';
import DocumentFolderDepartment from '../../../../database/models/document-folder-department.model';
import DocumentContent from '../../../../database/models/document-content.model';
import DocumentComment from '../../../../database/models/document-comment.model';
import OrganizationDepartment from '../../../../database/models/organization-department.model';
import CustomerSettings from '../../../../database/models/customer-settings.model';
import OrganizationMember from '../../../../database/models/organization-member.model';
import OrganizationPermissionSet from '../../../../database/models/organization-permission-set.model';
import StorageFile from '../../../../database/models/storage-file.model';
import SuggestedDocumentDate from '../../../../database/models/suggested-document-date.model';
import { DocumentType } from '../../../../database/models/document-type.model';
import { DocumentDocumentType } from '../../../../database/models/document-document-type.model';
import DocumentVersionExistingSignature from '../../../../database/models/document-version-existing-signature.model';

// Use Cases - Folders
import { CreateFolderUseCase } from './useCases/folders/create-folder.useCase';
import { ListFoldersUseCase } from './useCases/folders/list-folders.useCase';
import { GetFolderTreeUseCase } from './useCases/folders/get-folder-tree.useCase';
import { UpdateFolderUseCase } from './useCases/folders/update-folder.useCase';
import { GetFolderStatsUseCase } from './useCases/folders/get-folder-stats.useCase';
import { DeleteFolderUseCase } from './useCases/folders/delete-folder.useCase';
import { CheckFolderAccessUseCase } from './useCases/folders/check-folder-access.useCase';
import { MoveFolderUseCase } from './useCases/folders/move-folder.useCase';

// Use Cases - Documents
import { CreateDocumentUseCase } from './useCases/documents/create-document.useCase';
import { UploadVersionUseCase } from './useCases/documents/upload-version.useCase';
import { ListDocumentVersionsUseCase } from './useCases/documents/list-document-versions.useCase';
import { DeleteVersionUseCase } from './useCases/documents/delete-version.useCase';
import { SearchDocumentsUseCase } from './useCases/documents/search-documents.useCase';
import { GetDocumentStatsUseCase } from './useCases/documents/get-document-stats.useCase';
import { DeleteDocumentUseCase } from './useCases/documents/delete-document.useCase';
import { UpdateDocumentUseCase } from './useCases/documents/update-document.useCase';
import { MoveDocumentUseCase } from './useCases/documents/move-document.useCase';

// Use Cases - Dates
import { CreateDocumentDateUseCase } from './useCases/dates/create-document-date.useCase';
import { UpdateDocumentDateUseCase } from './useCases/dates/update-document-date.useCase';
import { DeleteDocumentDateUseCase } from './useCases/dates/delete-document-date.useCase';
import { ListDocumentDatesUseCase } from './useCases/dates/list-document-dates.useCase';
import { ResolveDocumentDateUseCase } from './useCases/dates/resolve-document-date.useCase';

// Use Cases - Date Notifications
import { CreateDateNotificationUseCase } from './useCases/date-notifications/create-date-notification.useCase';
import { ListDateNotificationsUseCase } from './useCases/date-notifications/list-date-notifications.useCase';
import { UpdateDateNotificationUseCase } from './useCases/date-notifications/update-date-notification.useCase';
import { DeleteDateNotificationUseCase } from './useCases/date-notifications/delete-date-notification.useCase';

// Use Cases - Dashboard
import { GetDashboardStatsUseCase } from './useCases/dashboard/get-dashboard-stats.useCase';
import { GetImportantDatesUseCase } from './useCases/dashboard/get-important-dates.useCase';
import { GetRecentActivitiesUseCase } from './useCases/dashboard/get-recent-activities.useCase';
import { GetDashboardChartsUseCase } from './useCases/dashboard/get-dashboard-charts.useCase';

// Use Cases - Access Control
import { CheckDocumentAccessUseCase } from './useCases/check-document-access.useCase';
import { ResolveDepartmentIdsUseCase } from './useCases/resolve-department-ids.useCase';

// Use Cases - Notifications
import { GetMembersWithDocumentAccessUseCase } from './useCases/get-members-with-document-access.useCase';
import { SendDocumentNotificationsUseCase } from './useCases/send-document-notifications.useCase';

// Use Cases - Suggested Dates
import { ListSuggestedDatesUseCase } from './useCases/suggested-dates/list-suggested-dates.useCase';
import { AcceptSuggestedDateUseCase } from './useCases/suggested-dates/accept-suggested-date.useCase';
import { RejectSuggestedDateUseCase } from './useCases/suggested-dates/reject-suggested-date.useCase';
import { GetPendingDatesCountUseCase } from './useCases/suggested-dates/get-pending-dates-count.useCase';

// Use Cases - Trash
import { ListTrashUseCase } from './useCases/trash/list-trash.useCase';
import { RestoreItemUseCase } from './useCases/trash/restore-item.useCase';
import { PermanentDeleteUseCase } from './useCases/trash/permanent-delete.useCase';
import { EmptyTrashUseCase } from './useCases/trash/empty-trash.useCase';
import { TrashAccessService } from './useCases/trash/trash-access.service';

// Use Cases - Comments
import { CreateCommentUseCase } from './useCases/comments/create-comment.useCase';
import { ListCommentsUseCase } from './useCases/comments/list-comments.useCase';
import { UpdateCommentUseCase } from './useCases/comments/update-comment.useCase';
import { DeleteCommentUseCase } from './useCases/comments/delete-comment.useCase';
import { ResolveCommentUseCase } from './useCases/comments/resolve-comment.useCase';
import { GetCommentRepliesUseCase } from './useCases/comments/get-comment-replies.useCase';

// Use Cases - Document Types
import { CreateDocumentTypeUseCase } from './useCases/document-types/create-document-type.useCase';
import { UpdateDocumentTypeUseCase } from './useCases/document-types/update-document-type.useCase';
import { DeleteDocumentTypeUseCase } from './useCases/document-types/delete-document-type.useCase';
import { ListDocumentTypesUseCase } from './useCases/document-types/list-document-types.useCase';
import { GetDocumentTypeUseCase } from './useCases/document-types/get-document-type.useCase';
import { AssignDocumentTypesUseCase } from './useCases/document-types/assign-document-types.useCase';
import { ListDocumentTypesByDocumentUseCase } from './useCases/document-types/list-document-types-by-document.useCase';

// Use Cases - Signatures
import { ExtractExistingSignaturesUseCase } from './useCases/signatures/extract-existing-signatures.useCase';
import { ListVersionSignaturesUseCase } from './useCases/signatures/list-version-signatures.useCase';

// Use Cases - PDF Protection
import { CheckPdfProtectionUseCase } from './useCases/documents/check-pdf-protection.useCase';

// Controllers - Folders
import { CreateFolderController } from './controllers/folders/create-folder.controller';
import { ListFoldersController } from './controllers/folders/list-folders.controller';
import { GetFolderTreeController } from './controllers/folders/get-folder-tree.controller';
import { UpdateFolderController } from './controllers/folders/update-folder.controller';
import { GetFolderStatsController } from './controllers/folders/get-folder-stats.controller';
import { DeleteFolderController } from './controllers/folders/delete-folder.controller';
import { MoveFolderController } from './controllers/folders/move-folder.controller';

// Controllers - Documents
import { CreateDocumentController } from './controllers/documents/create-document.controller';
import { ListDocumentVersionsController } from './controllers/documents/list-document-versions.controller';
import { UploadVersionController } from './controllers/documents/upload-version.controller';
import { DeleteVersionController } from './controllers/documents/delete-version.controller';
import { SearchDocumentsController } from './controllers/documents/search-documents.controller';
import { GetDocumentStatsController } from './controllers/documents/get-document-stats.controller';
import { DeleteDocumentController } from './controllers/documents/delete-document.controller';
import { UpdateDocumentController } from './controllers/documents/update-document.controller';
import { MoveDocumentController } from './controllers/documents/move-document.controller';
import { ListVersionSignaturesController } from './controllers/documents/list-version-signatures.controller';

// Controllers - Dates
import { CreateDocumentDateController } from './controllers/dates/create-document-date.controller';
import { UpdateDocumentDateController } from './controllers/dates/update-document-date.controller';
import { DeleteDocumentDateController } from './controllers/dates/delete-document-date.controller';
import { ListDocumentDatesController } from './controllers/dates/list-document-dates.controller';
import { ResolveDocumentDateController } from './controllers/dates/resolve-document-date.controller';

// Controllers - Date Notifications
import { CreateDateNotificationController } from './controllers/date-notifications/create-date-notification.controller';
import { ListDateNotificationsController } from './controllers/date-notifications/list-date-notifications.controller';
import { UpdateDateNotificationController } from './controllers/date-notifications/update-date-notification.controller';
import { DeleteDateNotificationController } from './controllers/date-notifications/delete-date-notification.controller';

// Controllers - Dashboard
import { GetDashboardStatsController } from './controllers/dashboard/get-dashboard-stats.controller';
import { GetImportantDatesController } from './controllers/dashboard/get-important-dates.controller';
import { GetRecentActivitiesController } from './controllers/dashboard/get-recent-activities.controller';
import { GetDashboardChartsController } from './controllers/dashboard/get-dashboard-charts.controller';

// Controllers - Suggested Dates
import { ListSuggestedDatesController } from './controllers/suggested-dates/list-suggested-dates.controller';
import { GetPendingCountController } from './controllers/suggested-dates/get-pending-count.controller';
import { AcceptSuggestedDateController } from './controllers/suggested-dates/accept-suggested-date.controller';
import { RejectSuggestedDateController } from './controllers/suggested-dates/reject-suggested-date.controller';

// Controllers - Trash
import { ListTrashController } from './controllers/trash/list-trash.controller';
import { RestoreItemController } from './controllers/trash/restore-item.controller';
import { PermanentDeleteController } from './controllers/trash/permanent-delete.controller';
import { EmptyTrashController } from './controllers/trash/empty-trash.controller';

// Controllers - Comments
import { CreateCommentController } from './controllers/comments/create-comment.controller';
import { ListCommentsController } from './controllers/comments/list-comments.controller';
import { UpdateCommentController } from './controllers/comments/update-comment.controller';
import { DeleteCommentController } from './controllers/comments/delete-comment.controller';
import { ResolveCommentController } from './controllers/comments/resolve-comment.controller';
import { GetCommentRepliesController } from './controllers/comments/get-comment-replies.controller';

// Controllers - Document Types
import { CreateDocumentTypeController } from './controllers/document-types/create-document-type.controller';
import { UpdateDocumentTypeController } from './controllers/document-types/update-document-type.controller';
import { DeleteDocumentTypeController } from './controllers/document-types/delete-document-type.controller';
import { ListDocumentTypesController } from './controllers/document-types/list-document-types.controller';
import { GetDocumentTypeController } from './controllers/document-types/get-document-type.controller';
import { AssignDocumentTypesController } from './controllers/document-types/assign-document-types.controller';
import { ListDocumentTypesByDocumentController } from './controllers/document-types/list-document-types-by-document.controller';

// Tasks
import { CleanupTrashTask } from './tasks/cleanup-trash.task';
import { SendDateNotificationsTask } from './tasks/send-date-notifications.task';

// Events
import { DocumentVersionCreatedPublisher } from './events/documentVersionCreated.publisher';
import { DocumentCreatedPublisher } from './events/documentCreated.publisher';
import { CommentCreatedPublisher } from './events/commentCreated.publisher';
import { RecalculateDocumentDepartmentsPublisher } from './events/recalculate-document-departments.publisher';
import { RecalculateFolderDepartmentsPublisher } from './events/recalculate-folder-departments.publisher';
import { RecalculateDocumentDepartmentsListener } from './events/recalculate-document-departments.listener';
import { RecalculateFolderDepartmentsListener } from './events/recalculate-folder-departments.listener';
import { DocumentVersionCreatedSignatureExtractionListener } from './events/documentVersionCreatedSignatureExtraction.listener';
import { DocumentVersionCreatedPdfProtectionListener } from './events/documentVersionCreatedPdfProtection.listener';

import { OrganizationProductsModule } from '../products/products.module';
import User from '../../../../database/models/user.model';
import SignatureRequest from '../../../../database/models/signature-request.model';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Document,
      DocumentFolder,
      DocumentVersion,
      DocumentDate,
      DocumentDateNotification,
      DocumentDateNotificationSent,
      DocumentDepartment,
      DocumentFolderDepartment,
      DocumentContent,
      DocumentComment,
      OrganizationDepartment,
      OrganizationMember,
      CustomerSettings,
      OrganizationPermissionSet,
      StorageFile,
      SuggestedDocumentDate,
      DocumentType,
      DocumentDocumentType,
      DocumentVersionExistingSignature,
      SignatureRequest,
      User,
    ]),
    StorageModule,
    DocumentIntelligenceModule,
    NotificationsModule,
    DocumentSignerModule,
    EmailModule,
    forwardRef(() => OrganizationProductsModule),
  ],
  controllers: [
    // Folder controllers
    CreateFolderController,
    ListFoldersController,
    GetFolderTreeController,
    UpdateFolderController,
    GetFolderStatsController,
    DeleteFolderController,
    MoveFolderController,

    // Dashboard controllers
    GetDashboardStatsController,
    GetImportantDatesController,
    GetRecentActivitiesController,
    GetDashboardChartsController,

    // Document controllers
    CreateDocumentController,
    ListDocumentVersionsController,
    UploadVersionController,
    DeleteVersionController,
    SearchDocumentsController,
    GetDocumentStatsController,
    DeleteDocumentController,
    UpdateDocumentController,
    MoveDocumentController,
    ListVersionSignaturesController,

    // Date controllers
    CreateDocumentDateController,
    UpdateDocumentDateController,
    DeleteDocumentDateController,
    ListDocumentDatesController,
    ResolveDocumentDateController,

    // Date notification controllers
    CreateDateNotificationController,
    ListDateNotificationsController,
    UpdateDateNotificationController,
    DeleteDateNotificationController,

    // Suggested dates controllers
    ListSuggestedDatesController,
    GetPendingCountController,
    AcceptSuggestedDateController,
    RejectSuggestedDateController,

    // Trash controllers
    ListTrashController,
    RestoreItemController,
    PermanentDeleteController,
    EmptyTrashController,

    // Comment controllers
    CreateCommentController,
    ListCommentsController,
    UpdateCommentController,
    DeleteCommentController,
    ResolveCommentController,
    GetCommentRepliesController,

    // Document Type controllers
    CreateDocumentTypeController,
    UpdateDocumentTypeController,
    DeleteDocumentTypeController,
    ListDocumentTypesController,
    GetDocumentTypeController,
    AssignDocumentTypesController,
    ListDocumentTypesByDocumentController,
  ],
  providers: [
    // Folder use cases
    CreateFolderUseCase,
    ListFoldersUseCase,
    GetFolderTreeUseCase,
    UpdateFolderUseCase,
    GetFolderStatsUseCase,
    DeleteFolderUseCase,
    CheckFolderAccessUseCase,
    MoveFolderUseCase,

    // Dashboard use cases
    GetDashboardStatsUseCase,
    GetImportantDatesUseCase,
    GetRecentActivitiesUseCase,
    GetDashboardChartsUseCase,

    // Document use cases
    CreateDocumentUseCase,
    UploadVersionUseCase,
    ListDocumentVersionsUseCase,
    DeleteVersionUseCase,
    SearchDocumentsUseCase,
    GetDocumentStatsUseCase,
    DeleteDocumentUseCase,
    UpdateDocumentUseCase,
    MoveDocumentUseCase,

    // Date use cases
    CreateDocumentDateUseCase,
    UpdateDocumentDateUseCase,
    DeleteDocumentDateUseCase,
    ListDocumentDatesUseCase,
    ResolveDocumentDateUseCase,

    // Date notification use cases
    CreateDateNotificationUseCase,
    ListDateNotificationsUseCase,
    UpdateDateNotificationUseCase,
    DeleteDateNotificationUseCase,

    // Access control
    CheckDocumentAccessUseCase,
    ResolveDepartmentIdsUseCase,

    // Notifications
    GetMembersWithDocumentAccessUseCase,
    SendDocumentNotificationsUseCase,

    // Suggested dates
    ListSuggestedDatesUseCase,
    AcceptSuggestedDateUseCase,
    RejectSuggestedDateUseCase,
    GetPendingDatesCountUseCase,

    // Trash use cases
    ListTrashUseCase,
    RestoreItemUseCase,
    PermanentDeleteUseCase,
    EmptyTrashUseCase,
    TrashAccessService,

    // Comment use cases
    CreateCommentUseCase,
    ListCommentsUseCase,
    UpdateCommentUseCase,
    DeleteCommentUseCase,
    ResolveCommentUseCase,
    GetCommentRepliesUseCase,

    // Document Type use cases
    CreateDocumentTypeUseCase,
    UpdateDocumentTypeUseCase,
    DeleteDocumentTypeUseCase,
    ListDocumentTypesUseCase,
    GetDocumentTypeUseCase,
    AssignDocumentTypesUseCase,
    ListDocumentTypesByDocumentUseCase,

    // Signature use cases
    ExtractExistingSignaturesUseCase,
    ListVersionSignaturesUseCase,

    // PDF Protection use cases
    CheckPdfProtectionUseCase,

    // Tasks
    CleanupTrashTask,
    SendDateNotificationsTask,

    // Events - Publishers
    DocumentVersionCreatedPublisher,
    DocumentCreatedPublisher,
    CommentCreatedPublisher,
    RecalculateDocumentDepartmentsPublisher,
    RecalculateFolderDepartmentsPublisher,

    // Events - Listeners
    RecalculateDocumentDepartmentsListener,
    RecalculateFolderDepartmentsListener,
    DocumentVersionCreatedSignatureExtractionListener,
    DocumentVersionCreatedPdfProtectionListener,
  ],
  exports: [
    CheckDocumentAccessUseCase,
    CreateFolderUseCase,
    ListFoldersUseCase,
    GetFolderTreeUseCase,
    CreateDocumentUseCase,
    UploadVersionUseCase,
    ListDocumentVersionsUseCase,
    GetMembersWithDocumentAccessUseCase,
    SendDocumentNotificationsUseCase,
    DocumentVersionCreatedPublisher,
    DocumentCreatedPublisher,
    RecalculateDocumentDepartmentsPublisher,
    RecalculateFolderDepartmentsPublisher,
    ResolveDepartmentIdsUseCase,
  ],
})
export class DocumentsModule {}
