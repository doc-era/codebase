import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import Organization from '../../database/models/organization.model';
import OrganizationMember from '../../database/models/organization-member.model';
import OrganizationPermission from '../../database/models/organization-permission.model';
import OrganizationPermissionSet from '../../database/models/organization-permission-set.model';
import OrganizationMemberPermissionSet from '../../database/models/organization-member-permission-set.model';
import OrganizationPermissionSetPermission from '../../database/models/organization-permission-set-permission.model';
import OrganizationInvitation from '../../database/models/organization-invitation.model';
import OrganizationDepartment from '../../database/models/organization-department.model';
import OrganizationMemberDepartment from '../../database/models/organization-member-department.model';
import User from '../../database/models/user.model';
import BiometricVerification from '../../database/models/biometric-verification.model';

// Use Cases
import { InitializeOrganizationPermissionSetsUseCase } from './useCases/initialize-organization-permission-sets.useCase';
import { CreateOrganizationUseCase } from './useCases/create-organization.useCase';
import { ListPermissionSetsUseCase } from './useCases/list-permission-sets.useCase';
import { ListPermissionsUseCase } from './useCases/list-permissions.useCase';
import { CreatePermissionSetUseCase } from './useCases/create-permission-set.useCase';
import { GetPermissionSetUseCase } from './useCases/get-permission-set.useCase';
import { UpdatePermissionSetUseCase } from './useCases/update-permission-set.useCase';
import { DeletePermissionSetUseCase } from './useCases/delete-permission-set.useCase';
import { InviteUserUseCase } from './useCases/invite-user.useCase';
import { AcceptInvitationUseCase } from './useCases/accept-invitation.useCase';
import { CancelInvitationUseCase } from './useCases/cancel-invitation.useCase';
import { ListInvitationsUseCase } from './useCases/list-invitations.useCase';
import { GetInvitationByTokenUseCase } from './useCases/get-invitation-by-token.useCase';
import { ListMembersUseCase } from './useCases/list-members.useCase';
import { UpdateMemberPermissionSetsUseCase } from './useCases/update-member-permission-sets.useCase';
import { UpdateOrganizationUseCase } from './useCases/update-organization.useCase';
import { UpdateOrganizationSlugUseCase } from './useCases/update-organization-slug.useCase';
import { UpdateMemberBiometricVerificationUseCase } from './useCases/update-member-biometric-verification.useCase';
import { GetCurrentMemberUseCase } from './useCases/get-current-member.useCase';

// Controllers
import { ListPermissionSetsController } from './controllers/list-permission-sets.controller';
import { ListPermissionsController } from './controllers/list-permissions.controller';
import { CreatePermissionSetController } from './controllers/create-permission-set.controller';
import { GetPermissionSetController } from './controllers/get-permission-set.controller';
import { UpdatePermissionSetController } from './controllers/update-permission-set.controller';
import { DeletePermissionSetController } from './controllers/delete-permission-set.controller';
import { InviteUserController } from './controllers/invite-user.controller';
import { ListInvitationsController } from './controllers/list-invitations.controller';
import { CancelInvitationController } from './controllers/cancel-invitation.controller';
import { AcceptInvitationController } from './controllers/accept-invitation.controller';
import { GetInvitationController } from './controllers/get-invitation.controller';
import { ListMembersController } from './controllers/list-members.controller';
import { UpdateMemberPermissionSetsController } from './controllers/update-member-permission-sets.controller';
import { UpdateOrganizationController } from './controllers/update-organization.controller';
import { UpdateOrganizationSlugController } from './controllers/update-organization-slug.controller';
import { UpdateMemberBiometricVerificationController } from './controllers/update-member-biometric-verification.controller';
import { GetCurrentMemberController } from './controllers/get-current-member.controller';

// Guards
import { OrganizationPermissionsGuard } from './guards/organization-permissions.guard';

// Shared
import { SharedModule } from '../../shared/shared.module';
import { EmailModule } from '../email/email.module';

// Submodules
import { DepartmentsModule } from './modules/departments/departments.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { DocumentIntelligenceModule } from './modules/document-intelligence/document-intelligence.module';
import { OrganizationProductsModule } from './modules/products/products.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { StripeModule } from './modules/stripe/stripe.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { DocumentWorkflowsModule } from './modules/document-workflows/document-workflows.module';
import { DocumentSignerModule } from './modules/document-signer/document-signer.module';
import { CustomersModule } from './modules/customers/customers.module';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Organization,
      OrganizationMember,
      OrganizationPermission,
      OrganizationPermissionSet,
      OrganizationMemberPermissionSet,
      OrganizationPermissionSetPermission,
      OrganizationInvitation,
      OrganizationDepartment,
      OrganizationMemberDepartment,
      User,
      BiometricVerification,
    ]),
    SharedModule,
    EmailModule,
    DepartmentsModule,
    DocumentsModule,
    DocumentIntelligenceModule,
    OrganizationProductsModule,
    SubscriptionsModule,
    StripeModule,
    NotificationsModule,
    DocumentWorkflowsModule,
    DocumentSignerModule,
    CustomersModule,
  ],
  controllers: [
    ListPermissionSetsController,
    ListPermissionsController,
    CreatePermissionSetController,
    GetPermissionSetController,
    UpdatePermissionSetController,
    DeletePermissionSetController,
    InviteUserController,
    ListInvitationsController,
    CancelInvitationController,
    AcceptInvitationController,
    GetInvitationController,
    ListMembersController,
    UpdateMemberPermissionSetsController,
    UpdateOrganizationController,
    UpdateOrganizationSlugController,
    UpdateMemberBiometricVerificationController,
    GetCurrentMemberController,
  ],
  providers: [
    InitializeOrganizationPermissionSetsUseCase,
    CreateOrganizationUseCase,
    ListPermissionSetsUseCase,
    ListPermissionsUseCase,
    CreatePermissionSetUseCase,
    GetPermissionSetUseCase,
    UpdatePermissionSetUseCase,
    DeletePermissionSetUseCase,
    InviteUserUseCase,
    AcceptInvitationUseCase,
    CancelInvitationUseCase,
    ListInvitationsUseCase,
    GetInvitationByTokenUseCase,
    ListMembersUseCase,
    UpdateMemberPermissionSetsUseCase,
    UpdateOrganizationUseCase,
    UpdateOrganizationSlugUseCase,
    UpdateMemberBiometricVerificationUseCase,
    GetCurrentMemberUseCase,
    OrganizationPermissionsGuard,
  ],
  exports: [
    InitializeOrganizationPermissionSetsUseCase,
    CreateOrganizationUseCase,
    AcceptInvitationUseCase,
    DepartmentsModule,
    DocumentsModule,
    DocumentIntelligenceModule,
    SubscriptionsModule,
    NotificationsModule,
    DocumentWorkflowsModule,
    DocumentSignerModule,
    CustomersModule,
  ],
})
export class OrganizationsModule {}
