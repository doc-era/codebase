import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Organization } from '../../../../database/models/organization.model';
import { OrganizationMember } from '../../../../database/models/organization-member.model';
import { Subscription } from '../../../../database/models/subscription.model';
import { Product } from '../../../../database/models/product.model';
import Document from '../../../../database/models/document.model';
import DocumentVersion from '../../../../database/models/document-version.model';
import SignatureRequest from '../../../../database/models/signature-request.model';

// Use Cases
import { ListOrganizationsUseCase } from './useCases/list-organizations.useCase';
import { ListPurgedDocumentsUseCase } from './useCases/list-purged-documents.useCase';
import { RestorePurgedItemUseCase } from './useCases/restore-purged-item.useCase';

// Controllers
import { ListOrganizationsController } from './controllers/list-organizations.controller';
import { ListPurgedDocumentsController } from './controllers/list-purged-documents.controller';
import { RestorePurgedItemController } from './controllers/restore-purged-item.controller';
import Admin from '../../../../database/models/admin.model';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Organization,
      OrganizationMember,
      Subscription,
      Product,
      Admin,
      Document,
      DocumentVersion,
      SignatureRequest,
    ]),
  ],
  controllers: [
    ListOrganizationsController,
    ListPurgedDocumentsController,
    RestorePurgedItemController,
  ],
  providers: [
    ListOrganizationsUseCase,
    ListPurgedDocumentsUseCase,
    // AuditService comes from the global AuditModule.
    RestorePurgedItemUseCase,
  ],
})
export class OrganizationsModule {}
