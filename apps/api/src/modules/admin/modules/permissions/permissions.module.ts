import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Admin } from '../../../../database/models/admin.model';
import { AdminPermission } from '../../../../database/models/admin-permission.model';
import { AdminPermissionSet } from '../../../../database/models/admin-permission-set.model';
import { AdminAdminPermissionSet } from '../../../../database/models/admin-admin-permission-set.model';
import { AdminPermissionSetPermission } from '../../../../database/models/admin-permission-set-permission.model';

// Use Cases
import { GetAdminPermissionsUseCase } from './useCases/get-admin-permissions.useCase';
import { ListPermissionsUseCase } from './useCases/list-permissions.useCase';
import { ListPermissionSetsUseCase } from './useCases/list-permission-sets.useCase';
import { CreatePermissionSetUseCase } from './useCases/create-permission-set.useCase';
import { UpdatePermissionSetUseCase } from './useCases/update-permission-set.useCase';
import { DeletePermissionSetUseCase } from './useCases/delete-permission-set.useCase';
import { GetPermissionSetUseCase } from './useCases/get-permission-set.useCase';
import { UpdatePermissionSetPermissionsUseCase } from './useCases/update-permission-set-permissions.useCase';
import { UpdatePermissionSetAdminsUseCase } from './useCases/update-permission-set-admins.useCase';

// Controllers
import { GetAdminPermissionsController } from './controllers/get-admin-permissions.controller';
import { ListPermissionsController } from './controllers/list-permissions.controller';
import { ListPermissionSetsController } from './controllers/list-permission-sets.controller';
import { CreatePermissionSetController } from './controllers/create-permission-set.controller';
import { UpdatePermissionSetController } from './controllers/update-permission-set.controller';
import { DeletePermissionSetController } from './controllers/delete-permission-set.controller';
import { GetPermissionSetController } from './controllers/get-permission-set.controller';
import { UpdatePermissionSetPermissionsController } from './controllers/update-permission-set-permissions.controller';
import { UpdatePermissionSetAdminsController } from './controllers/update-permission-set-admins.controller';

// Guards
import { AdminPermissionsGuard } from './guards/admin-permissions.guard';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Admin,
      AdminPermission,
      AdminPermissionSet,
      AdminAdminPermissionSet,
      AdminPermissionSetPermission,
    ]),
  ],
  controllers: [
    GetAdminPermissionsController,
    ListPermissionsController,
    ListPermissionSetsController,
    CreatePermissionSetController,
    UpdatePermissionSetController,
    DeletePermissionSetController,
    GetPermissionSetController,
    UpdatePermissionSetPermissionsController,
    UpdatePermissionSetAdminsController,
  ],
  providers: [
    GetAdminPermissionsUseCase,
    ListPermissionsUseCase,
    ListPermissionSetsUseCase,
    CreatePermissionSetUseCase,
    UpdatePermissionSetUseCase,
    DeletePermissionSetUseCase,
    GetPermissionSetUseCase,
    UpdatePermissionSetPermissionsUseCase,
    UpdatePermissionSetAdminsUseCase,
    AdminPermissionsGuard,
  ],
  exports: [AdminPermissionsGuard],
})
export class AdminPermissionsModule {}
