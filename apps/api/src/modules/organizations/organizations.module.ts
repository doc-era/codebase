import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import Organization from '../../database/models/organization.model';
import OrganizationMember from '../../database/models/organization-member.model';
import OrganizationPermission from '../../database/models/organization-permission.model';
import OrganizationPermissionSet from '../../database/models/organization-permission-set.model';
import OrganizationMemberPermissionSet from '../../database/models/organization-member-permission-set.model';
import OrganizationPermissionSetPermission from '../../database/models/organization-permission-set-permission.model';

// Use Cases
import { InitializeOrganizationPermissionSetsUseCase } from './useCases/initialize-organization-permission-sets.useCase';
import { ListPermissionSetsUseCase } from './useCases/list-permission-sets.useCase';
import { ListPermissionsUseCase } from './useCases/list-permissions.useCase';
import { CreatePermissionSetUseCase } from './useCases/create-permission-set.useCase';
import { GetPermissionSetUseCase } from './useCases/get-permission-set.useCase';
import { UpdatePermissionSetUseCase } from './useCases/update-permission-set.useCase';
import { DeletePermissionSetUseCase } from './useCases/delete-permission-set.useCase';

// Controllers
import { ListPermissionSetsController } from './controllers/list-permission-sets.controller';
import { ListPermissionsController } from './controllers/list-permissions.controller';
import { CreatePermissionSetController } from './controllers/create-permission-set.controller';
import { GetPermissionSetController } from './controllers/get-permission-set.controller';
import { UpdatePermissionSetController } from './controllers/update-permission-set.controller';
import { DeletePermissionSetController } from './controllers/delete-permission-set.controller';

// Guards
import { OrganizationPermissionsGuard } from './guards/organization-permissions.guard';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Organization,
      OrganizationMember,
      OrganizationPermission,
      OrganizationPermissionSet,
      OrganizationMemberPermissionSet,
      OrganizationPermissionSetPermission,
    ]),
  ],
  controllers: [
    ListPermissionSetsController,
    ListPermissionsController,
    CreatePermissionSetController,
    GetPermissionSetController,
    UpdatePermissionSetController,
    DeletePermissionSetController,
  ],
  providers: [
    InitializeOrganizationPermissionSetsUseCase,
    ListPermissionSetsUseCase,
    ListPermissionsUseCase,
    CreatePermissionSetUseCase,
    GetPermissionSetUseCase,
    UpdatePermissionSetUseCase,
    DeletePermissionSetUseCase,
    OrganizationPermissionsGuard,
  ],
  exports: [InitializeOrganizationPermissionSetsUseCase],
})
export class OrganizationsModule {}
