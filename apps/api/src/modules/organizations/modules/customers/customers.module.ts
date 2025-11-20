import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import Customer from '../../../../database/models/customer.model';
import CustomerField from '../../../../database/models/customer-field.model';
import CustomerDocument from '../../../../database/models/customer-document.model';
import Organization from '../../../../database/models/organization.model';
import OrganizationMember from '../../../../database/models/organization-member.model';
import Document from '../../../../database/models/document.model';
import { SharedModule } from '../../../../shared/shared.module';
import { AuditModule } from '../../../audit/audit.module';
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
import { UnlinkDocumentFromCustomerUseCase } from './useCases/unlink-document-from-customer.useCase';
import { ListCustomerDocumentsUseCase } from './useCases/list-customer-documents.useCase';
import { ListDocumentCustomersUseCase } from './useCases/list-document-customers.useCase';
import { GetCustomerStatsUseCase } from './useCases/get-customer-stats.useCase';
import { GetCustomerDocumentStatsUseCase } from './useCases/get-customer-document-stats.useCase';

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
import { UnlinkDocumentFromCustomerController } from './controllers/unlink-document-from-customer.controller';
import { ListCustomerDocumentsController } from './controllers/list-customer-documents.controller';
import { ListDocumentCustomersController } from './controllers/list-document-customers.controller';
import { GetCustomerStatsController } from './controllers/get-customer-stats.controller';
import { GetCustomerDocumentStatsController } from './controllers/get-customer-document-stats.controller';

// Services
import { CustomerFieldValidationService } from './services/customer-field-validation.service';

// Events
import { CustomerCreatedPublisher } from './events/customer-created.publisher';
import { CustomerUpdatedPublisher } from './events/customer-updated.publisher';
import { CustomerDeletedPublisher } from './events/customer-deleted.publisher';
import { CustomerFieldCreatedPublisher } from './events/customer-field-created.publisher';
import { CustomerDocumentLinkedPublisher } from './events/customer-document-linked.publisher';
import { CustomerDocumentUnlinkedPublisher } from './events/customer-document-unlinked.publisher';

// Guards
import { CustomerProductGuard } from './guards/customer-product.guard';
import Subscription from '../../../../database/models/subscription.model';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Customer,
      CustomerField,
      CustomerDocument,
      Organization,
      OrganizationMember,
      Document,
      Subscription,
    ]),
    SharedModule,
    AuditModule,
    OrganizationProductsModule,
    DocumentsModule,
  ],
  controllers: [
    // Customer Fields controllers must be registered BEFORE customer controllers
    // to avoid route conflicts (e.g., /fields vs /:customerId)
    CreateCustomerFieldController,
    ListCustomerFieldsController,
    GetCustomerFieldController,
    UpdateCustomerFieldController,
    DeleteCustomerFieldController,
    ReorderCustomerFieldsController,
    // Customer controllers
    CreateCustomerController,
    ListCustomersController,
    SearchCustomersController,
    GetCustomerController,
    UpdateCustomerController,
    DeleteCustomerController,
    // Customer document controllers
    LinkDocumentToCustomerController,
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
    UnlinkDocumentFromCustomerUseCase,
    ListCustomerDocumentsUseCase,
    ListDocumentCustomersUseCase,
    GetCustomerStatsUseCase,
    GetCustomerDocumentStatsUseCase,
    CustomerFieldValidationService,
    CustomerCreatedPublisher,
    CustomerUpdatedPublisher,
    CustomerDeletedPublisher,
    CustomerFieldCreatedPublisher,
    CustomerDocumentLinkedPublisher,
    CustomerDocumentUnlinkedPublisher,
    CustomerProductGuard,
  ],
  exports: [],
})
export class CustomersModule {}
