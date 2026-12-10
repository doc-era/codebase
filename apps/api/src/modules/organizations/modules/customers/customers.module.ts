import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import Customer from '../../../../database/models/customer.model';
import CustomerField from '../../../../database/models/customer-field.model';
import CustomerDocument from '../../../../database/models/customer-document.model';
import { SignatureRequest } from '../../../../database/models/signature-request.model';
import { SignatureRequestSigner } from '../../../../database/models/signature-request-signer.model';
import ServiceFlow from '../../../../database/models/service-flow.model';
import ServiceFlowStep from '../../../../database/models/service-flow-step.model';
import ServiceFlowStepDocument from '../../../../database/models/service-flow-step-document.model';
import ServiceFlowStepDependency from '../../../../database/models/service-flow-step-dependency.model';
import CustomerServiceFlow from '../../../../database/models/customer-service-flow.model';
import CustomerServiceFlowStep from '../../../../database/models/customer-service-flow-step.model';
import CustomerServiceFlowStepDocument from '../../../../database/models/customer-service-flow-step-document.model';
import CustomerServiceFlowFinancialEntry from '../../../../database/models/customer-service-flow-financial-entry.model';
import DocumentVersion from '../../../../database/models/document-version.model';
import { DocumentType } from '../../../../database/models/document-type.model';
import Organization from '../../../../database/models/organization.model';
import OrganizationMember from '../../../../database/models/organization-member.model';
import Document from '../../../../database/models/document.model';
import { SharedModule } from '../../../../shared/shared.module';
import { AuditModule } from '../../../audit/audit.module';
import { EmailModule } from '../../../email/email.module';
import { OrganizationProductsModule } from '../products/products.module';
import { DocumentsModule } from '../documents/documents.module';

// Use Cases
import { CheckCustomerProductActiveUseCase } from './useCases/check-customer-product-active.useCase';
import { GetCurrentMemberUseCase } from './useCases/get-current-member.useCase';
import { CreateCustomerUseCase } from './useCases/create-customer.useCase';
import { GetCustomerUseCase } from './useCases/get-customer.useCase';
import { UpdateCustomerUseCase } from './useCases/update-customer.useCase';
import { DeleteCustomerUseCase } from './useCases/delete-customer.useCase';
import { ListCustomersUseCase } from './useCases/list-customers.useCase';
import { SearchCustomersUseCase } from './useCases/search-customers.useCase';
import { CreateCustomerFieldUseCase } from './useCases/create-customer-field.useCase';
import { ListCustomerFieldsUseCase } from './useCases/list-customer-fields.useCase';
import { GetCustomerFieldUseCase } from './useCases/get-customer-field.useCase';
import { UpdateCustomerFieldUseCase } from './useCases/update-customer-field.useCase';
import { DeleteCustomerFieldUseCase } from './useCases/delete-customer-field.useCase';
import { ReorderCustomerFieldsUseCase } from './useCases/reorder-customer-fields.useCase';
import { LinkDocumentToCustomerUseCase } from './useCases/link-document-to-customer.useCase';
import { CreateCustomerDocumentLinkUseCase } from './useCases/create-customer-document-link.useCase';
import { UploadCustomerDocumentUseCase } from './useCases/upload-customer-document.useCase';
import { UnlinkDocumentFromCustomerUseCase } from './useCases/unlink-document-from-customer.useCase';
import { ListCustomerDocumentsUseCase } from './useCases/list-customer-documents.useCase';
import { ListDocumentCustomersUseCase } from './useCases/list-document-customers.useCase';
import { GetCustomerStatsUseCase } from './useCases/get-customer-stats.useCase';
import { GetCustomerDocumentStatsUseCase } from './useCases/get-customer-document-stats.useCase';
// Settings Use Cases
import { GetCustomerSettingsUseCase } from './useCases/settings/get-customer-settings.useCase';
import { UpdateCustomerSettingsUseCase } from './useCases/settings/update-customer-settings.useCase';
import { RequestCustomerFoldersBackfillUseCase } from './useCases/settings/request-customer-folders-backfill.useCase';
// Portal Use Cases
import { UpdatePortalSettingsUseCase } from './useCases/portal/update-portal-settings.useCase';
import { InviteCustomerToPortalUseCase } from './useCases/portal/invite-customer-to-portal.useCase';
import { ResendPortalInviteUseCase } from './useCases/portal/resend-portal-invite.useCase';
import { RevokeCustomerPortalAccessUseCase } from './useCases/portal/revoke-customer-portal-access.useCase';
import { GetCustomerPortalAccessUseCase } from './useCases/portal/get-customer-portal-access.useCase';
import { ShareCustomerDocumentUseCase } from './useCases/portal/share-customer-document.useCase';
import { UnshareCustomerDocumentUseCase } from './useCases/portal/unshare-customer-document.useCase';
import { UpdateSharedDocumentVersionUseCase } from './useCases/portal/update-shared-document-version.useCase';
import { CreateDocumentRequestUseCase } from './useCases/portal/requests/create-document-request.useCase';
import { ListDocumentRequestsUseCase } from './useCases/portal/requests/list-document-requests.useCase';
import { CancelDocumentRequestUseCase } from './useCases/portal/requests/cancel-document-request.useCase';
import { AcceptDocumentRequestUseCase } from './useCases/portal/requests/accept-document-request.useCase';
import { RejectDocumentRequestUseCase } from './useCases/portal/requests/reject-document-request.useCase';
import { CreateCustomerTaskUseCase } from './useCases/portal/tasks/create-customer-task.useCase';
import { ListCustomerTasksUseCase } from './useCases/portal/tasks/list-customer-tasks.useCase';
import { UpdateCustomerTaskUseCase } from './useCases/portal/tasks/update-customer-task.useCase';
import { CancelCustomerTaskUseCase } from './useCases/portal/tasks/cancel-customer-task.useCase';
import { CompleteCustomerTaskUseCase } from './useCases/portal/tasks/complete-customer-task.useCase';
// Client Folders Use Cases
import { EnsureCustomerFolderUseCase } from './useCases/folders/ensure-customer-folder.useCase';
import { EnsureServiceFlowFolderUseCase } from './useCases/folders/ensure-service-flow-folder.useCase';
import { ApplyFolderTemplateUseCase } from './useCases/folders/apply-folder-template.useCase';
import { RequestApplyFolderTemplatesUseCase } from './useCases/settings/request-apply-folder-templates.useCase';
// Service Flows Use Cases
import { CreateServiceFlowUseCase } from './useCases/service-flows/create-service-flow.useCase';
import { ListServiceFlowsUseCase } from './useCases/service-flows/list-service-flows.useCase';
import { GetServiceFlowUseCase } from './useCases/service-flows/get-service-flow.useCase';
import { UpdateServiceFlowUseCase } from './useCases/service-flows/update-service-flow.useCase';
import { DeleteServiceFlowUseCase } from './useCases/service-flows/delete-service-flow.useCase';
import { CreateServiceFlowStepUseCase } from './useCases/service-flows/create-service-flow-step.useCase';
import { UpdateServiceFlowStepUseCase } from './useCases/service-flows/update-service-flow-step.useCase';
import { DeleteServiceFlowStepUseCase } from './useCases/service-flows/delete-service-flow-step.useCase';
import { ReorderServiceFlowStepsUseCase } from './useCases/service-flows/reorder-service-flow-steps.useCase';
import { GetServiceFlowStepUseCase } from './useCases/service-flows/get-service-flow-step.useCase';
import { CreateServiceFlowStepDocumentUseCase } from './useCases/service-flows/create-service-flow-step-document.useCase';
import { UpdateServiceFlowStepDocumentUseCase } from './useCases/service-flows/update-service-flow-step-document.useCase';
import { DeleteServiceFlowStepDocumentUseCase } from './useCases/service-flows/delete-service-flow-step-document.useCase';
import { ListServiceFlowStepDocumentsUseCase } from './useCases/service-flows/list-service-flow-step-documents.useCase';
import { CreateServiceFlowStepDependencyUseCase } from './useCases/service-flows/create-service-flow-step-dependency.useCase';
import { DeleteServiceFlowStepDependencyUseCase } from './useCases/service-flows/delete-service-flow-step-dependency.useCase';
import { GetServiceFlowStepDependenciesUseCase } from './useCases/service-flows/get-service-flow-step-dependencies.useCase';
// Customer Service Flows Use Cases
import { CreateCustomerServiceFlowUseCase } from './useCases/customer-service-flows/create-customer-service-flow.useCase';
import { ListCustomerServiceFlowsUseCase } from './useCases/customer-service-flows/list-customer-service-flows.useCase';
import { GetCustomerServiceFlowUseCase } from './useCases/customer-service-flows/get-customer-service-flow.useCase';
import { CreateCustomerServiceFlowStepDocumentUseCase } from './useCases/customer-service-flows/create-customer-service-flow-step-document.useCase';
import { AdvanceCustomerServiceFlowStepUseCase } from './useCases/customer-service-flows/advance-customer-service-flow-step.useCase';
import { ListCustomerServiceFlowFinancialEntriesUseCase } from './useCases/customer-service-flows/list-customer-service-flow-financial-entries.useCase';
import { CreateCustomerServiceFlowFinancialEntryUseCase } from './useCases/customer-service-flows/create-customer-service-flow-financial-entry.useCase';
import { UpdateCustomerServiceFlowFinancialEntryUseCase } from './useCases/customer-service-flows/update-customer-service-flow-financial-entry.useCase';
import { DeleteCustomerServiceFlowFinancialEntryUseCase } from './useCases/customer-service-flows/delete-customer-service-flow-financial-entry.useCase';

// Controllers
import { CreateCustomerController } from './controllers/create-customer.controller';
import { GetCustomerController } from './controllers/get-customer.controller';
import { UpdateCustomerController } from './controllers/update-customer.controller';
import { DeleteCustomerController } from './controllers/delete-customer.controller';
import { ListCustomersController } from './controllers/list-customers.controller';
import { SearchCustomersController } from './controllers/search-customers.controller';
import { CreateCustomerFieldController } from './controllers/create-customer-field.controller';
import { ListCustomerFieldsController } from './controllers/list-customer-fields.controller';
import { GetCustomerFieldController } from './controllers/get-customer-field.controller';
import { UpdateCustomerFieldController } from './controllers/update-customer-field.controller';
import { DeleteCustomerFieldController } from './controllers/delete-customer-field.controller';
import { ReorderCustomerFieldsController } from './controllers/reorder-customer-fields.controller';
import { LinkDocumentToCustomerController } from './controllers/link-document-to-customer.controller';
import { UploadCustomerDocumentController } from './controllers/upload-customer-document.controller';
import { UnlinkDocumentFromCustomerController } from './controllers/unlink-document-from-customer.controller';
import { ListCustomerDocumentsController } from './controllers/list-customer-documents.controller';
import { ListDocumentCustomersController } from './controllers/list-document-customers.controller';
import { GetCustomerStatsController } from './controllers/get-customer-stats.controller';
import { GetCustomerDocumentStatsController } from './controllers/get-customer-document-stats.controller';
// Portal Controllers
import { CustomerPortalAccessController } from './controllers/portal/customer-portal-access.controller';
import { CustomerDocumentSharingController } from './controllers/portal/customer-document-sharing.controller';
import { CustomerDocumentRequestsController } from './controllers/portal/customer-document-requests.controller';
import { CustomerTasksController } from './controllers/portal/customer-tasks.controller';
// Settings Controllers
import { CustomerSettingsController } from './controllers/customer-settings.controller';
// Service Flows Controllers
import { CreateServiceFlowController } from './controllers/service-flows/create-service-flow.controller';
import { ListServiceFlowsController } from './controllers/service-flows/list-service-flows.controller';
import { GetServiceFlowController } from './controllers/service-flows/get-service-flow.controller';
import { UpdateServiceFlowController } from './controllers/service-flows/update-service-flow.controller';
import { DeleteServiceFlowController } from './controllers/service-flows/delete-service-flow.controller';
import { CreateServiceFlowStepController } from './controllers/service-flows/create-service-flow-step.controller';
import { UpdateServiceFlowStepController } from './controllers/service-flows/update-service-flow-step.controller';
import { DeleteServiceFlowStepController } from './controllers/service-flows/delete-service-flow-step.controller';
import { ReorderServiceFlowStepsController } from './controllers/service-flows/reorder-service-flow-steps.controller';
import { CreateServiceFlowStepDocumentController } from './controllers/service-flows/create-service-flow-step-document.controller';
import { UpdateServiceFlowStepDocumentController } from './controllers/service-flows/update-service-flow-step-document.controller';
import { DeleteServiceFlowStepDocumentController } from './controllers/service-flows/delete-service-flow-step-document.controller';
import { ListServiceFlowStepDocumentsController } from './controllers/service-flows/list-service-flow-step-documents.controller';
import { CreateServiceFlowStepDependencyController } from './controllers/service-flows/create-service-flow-step-dependency.controller';
import { DeleteServiceFlowStepDependencyController } from './controllers/service-flows/delete-service-flow-step-dependency.controller';
// Customer Service Flows Controllers
import { CreateCustomerServiceFlowController } from './controllers/customer-service-flows/create-customer-service-flow.controller';
import { ListCustomerServiceFlowsController } from './controllers/customer-service-flows/list-customer-service-flows.controller';
import { GetCustomerServiceFlowController } from './controllers/customer-service-flows/get-customer-service-flow.controller';
import { CreateCustomerServiceFlowStepDocumentController } from './controllers/customer-service-flows/create-customer-service-flow-step-document.controller';
import { AdvanceCustomerServiceFlowStepController } from './controllers/customer-service-flows/advance-customer-service-flow-step.controller';
import { ListCustomerServiceFlowFinancialEntriesController } from './controllers/customer-service-flows/list-customer-service-flow-financial-entries.controller';
import { CreateCustomerServiceFlowFinancialEntryController } from './controllers/customer-service-flows/create-customer-service-flow-financial-entry.controller';
import { UpdateCustomerServiceFlowFinancialEntryController } from './controllers/customer-service-flows/update-customer-service-flow-financial-entry.controller';
import { DeleteCustomerServiceFlowFinancialEntryController } from './controllers/customer-service-flows/delete-customer-service-flow-financial-entry.controller';

// Services
import { CustomerFieldValidationService } from './services/customer-field-validation.service';
import { LexorankService } from './services/lexorank.service';
import { UniqueFolderCreatorService } from './services/unique-folder-creator.service';

// Events
import { CustomerCreatedPublisher } from './events/customer-created.publisher';
import { CustomerUpdatedPublisher } from './events/customer-updated.publisher';
import { CustomerDeletedPublisher } from './events/customer-deleted.publisher';
import { CustomerFoldersBackfillRequestedPublisher } from './events/customer-folders-backfill-requested.publisher';
import { CustomerFoldersBackfillListener } from './events/customer-folders-backfill.listener';
import SignedDocumentVersion from '../../../../database/models/signed-document-version.model';
import { SignedDocumentPortalShareListener } from './events/signed-document-portal-share.listener';
import { CustomerFieldCreatedPublisher } from './events/customer-field-created.publisher';
import { CustomerDocumentLinkedPublisher } from './events/customer-document-linked.publisher';
import { CustomerDocumentUnlinkedPublisher } from './events/customer-document-unlinked.publisher';

// Guards
import { CustomerProductGuard } from './guards/customer-product.guard';
import CustomerSettings from '../../../../database/models/customer-settings.model';
import DocumentFolder from '../../../../database/models/document-folder.model';
import CustomerAccount from '../../../../database/models/customer-account.model';
import CustomerAccountToken from '../../../../database/models/customer-account-token.model';
import Subscription from '../../../../database/models/subscription.model';
import CustomerDocumentRequest from '../../../../database/models/customer-document-request.model';
import CustomerDocumentRequestFile from '../../../../database/models/customer-document-request-file.model';
import CustomerTask from '../../../../database/models/customer-task.model';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Customer,
      CustomerField,
      CustomerDocument,
      SignatureRequest,
      SignatureRequestSigner,
      SignedDocumentVersion,
      ServiceFlow,
      ServiceFlowStep,
      ServiceFlowStepDocument,
      ServiceFlowStepDependency,
      CustomerServiceFlow,
      CustomerServiceFlowStep,
      CustomerServiceFlowStepDocument,
      CustomerServiceFlowFinancialEntry,
      DocumentVersion,
      DocumentType,
      Organization,
      OrganizationMember,
      Document,
      Subscription,
      CustomerSettings,
      DocumentFolder,
      CustomerAccount,
      CustomerAccountToken,
      CustomerDocumentRequest,
      CustomerDocumentRequestFile,
      CustomerTask,
    ]),
    SharedModule,
    AuditModule,
    EmailModule,
    OrganizationProductsModule,
    DocumentsModule,
  ],
  controllers: [
    // Settings controller lives on its own path (customer-settings)
    CustomerSettingsController,
    // Portal access lives under customers/:customerId/portal-access
    CustomerPortalAccessController,
    // Portal document sharing: customers/:customerId/documents/:documentId/portal
    CustomerDocumentSharingController,
    // Document requests: customers/:customerId/document-requests
    CustomerDocumentRequestsController,
    // Tasks: customers/:customerId/tasks
    CustomerTasksController,
    // Customer Fields controllers must be registered BEFORE customer controllers
    // to avoid route conflicts (e.g., /fields vs /:customerId)
    CreateCustomerFieldController,
    ListCustomerFieldsController,
    GetCustomerFieldController,
    UpdateCustomerFieldController,
    DeleteCustomerFieldController,
    ReorderCustomerFieldsController,
    // Service Flows controllers must be registered BEFORE customer controllers
    // to avoid route conflicts (e.g., /service-flows vs /:customerId)
    CreateServiceFlowController,
    ListServiceFlowsController,
    GetServiceFlowController,
    UpdateServiceFlowController,
    DeleteServiceFlowController,
    CreateServiceFlowStepController,
    UpdateServiceFlowStepController,
    DeleteServiceFlowStepController,
    ReorderServiceFlowStepsController,
    CreateServiceFlowStepDocumentController,
    UpdateServiceFlowStepDocumentController,
    DeleteServiceFlowStepDocumentController,
    ListServiceFlowStepDocumentsController,
    CreateServiceFlowStepDependencyController,
    DeleteServiceFlowStepDependencyController,
    // Customer Service Flows controllers must be registered BEFORE customer controllers
    // to avoid route conflicts (e.g., /:customerId/service-flows vs /:customerId)
    CreateCustomerServiceFlowController,
    ListCustomerServiceFlowsController,
    GetCustomerServiceFlowController,
    CreateCustomerServiceFlowStepDocumentController,
    AdvanceCustomerServiceFlowStepController,
    ListCustomerServiceFlowFinancialEntriesController,
    CreateCustomerServiceFlowFinancialEntryController,
    UpdateCustomerServiceFlowFinancialEntryController,
    DeleteCustomerServiceFlowFinancialEntryController,
    // Customer controllers (must be after specific routes)
    CreateCustomerController,
    ListCustomersController,
    SearchCustomersController,
    GetCustomerController,
    UpdateCustomerController,
    DeleteCustomerController,
    // Customer document controllers
    LinkDocumentToCustomerController,
    UploadCustomerDocumentController,
    UnlinkDocumentFromCustomerController,
    ListCustomerDocumentsController,
    ListDocumentCustomersController,
    // Stats controllers
    GetCustomerStatsController,
    GetCustomerDocumentStatsController,
  ],
  providers: [
    CheckCustomerProductActiveUseCase,
    GetCurrentMemberUseCase,
    CreateCustomerUseCase,
    GetCustomerUseCase,
    UpdateCustomerUseCase,
    DeleteCustomerUseCase,
    ListCustomersUseCase,
    SearchCustomersUseCase,
    CreateCustomerFieldUseCase,
    ListCustomerFieldsUseCase,
    GetCustomerFieldUseCase,
    UpdateCustomerFieldUseCase,
    DeleteCustomerFieldUseCase,
    ReorderCustomerFieldsUseCase,
    LinkDocumentToCustomerUseCase,
    CreateCustomerDocumentLinkUseCase,
    UploadCustomerDocumentUseCase,
    UnlinkDocumentFromCustomerUseCase,
    ListCustomerDocumentsUseCase,
    ListDocumentCustomersUseCase,
    GetCustomerStatsUseCase,
    GetCustomerDocumentStatsUseCase,
    // Service Flows Use Cases
    CreateServiceFlowUseCase,
    ListServiceFlowsUseCase,
    GetServiceFlowUseCase,
    UpdateServiceFlowUseCase,
    DeleteServiceFlowUseCase,
    CreateServiceFlowStepUseCase,
    UpdateServiceFlowStepUseCase,
    DeleteServiceFlowStepUseCase,
    ReorderServiceFlowStepsUseCase,
    GetServiceFlowStepUseCase,
    CreateServiceFlowStepDocumentUseCase,
    UpdateServiceFlowStepDocumentUseCase,
    DeleteServiceFlowStepDocumentUseCase,
    ListServiceFlowStepDocumentsUseCase,
    CreateServiceFlowStepDependencyUseCase,
    DeleteServiceFlowStepDependencyUseCase,
    GetServiceFlowStepDependenciesUseCase,
    // Customer Service Flows Use Cases
    CreateCustomerServiceFlowUseCase,
    ListCustomerServiceFlowsUseCase,
    GetCustomerServiceFlowUseCase,
    CreateCustomerServiceFlowStepDocumentUseCase,
    AdvanceCustomerServiceFlowStepUseCase,
    ListCustomerServiceFlowFinancialEntriesUseCase,
    CreateCustomerServiceFlowFinancialEntryUseCase,
    UpdateCustomerServiceFlowFinancialEntryUseCase,
    DeleteCustomerServiceFlowFinancialEntryUseCase,
    // Services
    CustomerFieldValidationService,
    LexorankService,
    GetCustomerSettingsUseCase,
    UpdateCustomerSettingsUseCase,
    RequestCustomerFoldersBackfillUseCase,
    UpdatePortalSettingsUseCase,
    InviteCustomerToPortalUseCase,
    ResendPortalInviteUseCase,
    RevokeCustomerPortalAccessUseCase,
    GetCustomerPortalAccessUseCase,
    ShareCustomerDocumentUseCase,
    UnshareCustomerDocumentUseCase,
    UpdateSharedDocumentVersionUseCase,
    CreateDocumentRequestUseCase,
    ListDocumentRequestsUseCase,
    CancelDocumentRequestUseCase,
    AcceptDocumentRequestUseCase,
    RejectDocumentRequestUseCase,
    CreateCustomerTaskUseCase,
    ListCustomerTasksUseCase,
    UpdateCustomerTaskUseCase,
    CancelCustomerTaskUseCase,
    CompleteCustomerTaskUseCase,
    EnsureCustomerFolderUseCase,
    EnsureServiceFlowFolderUseCase,
    ApplyFolderTemplateUseCase,
    RequestApplyFolderTemplatesUseCase,
    UniqueFolderCreatorService,
    CustomerFoldersBackfillRequestedPublisher,
    CustomerFoldersBackfillListener,
    SignedDocumentPortalShareListener,
    CustomerCreatedPublisher,
    CustomerUpdatedPublisher,
    CustomerDeletedPublisher,
    CustomerFieldCreatedPublisher,
    CustomerDocumentLinkedPublisher,
    CustomerDocumentUnlinkedPublisher,
    CustomerProductGuard,
  ],
  // The portal's request submit creates the client folder when missing
  exports: [EnsureCustomerFolderUseCase],
})
export class CustomersModule {}
