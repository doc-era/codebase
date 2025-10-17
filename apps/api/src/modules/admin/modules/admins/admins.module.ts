import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Admin } from '../../../../database/models/admin.model';
import { AdminPermissionSet } from '../../../../database/models/admin-permission-set.model';
import { AdminAdminPermissionSet } from '../../../../database/models/admin-admin-permission-set.model';
import { AdminPermission } from '../../../../database/models/admin-permission.model';

// Use Cases
import { CreateAdminUseCase } from './useCases/create-admin.useCase';
import { UpdateAdminUseCase } from './useCases/update-admin.useCase';
import { DeleteAdminUseCase } from './useCases/delete-admin.useCase';
import { GetAdminUseCase } from './useCases/get-admin.useCase';
import { ChangeAdminPasswordUseCase } from './useCases/change-admin-password.useCase';
import { ListAdminsUseCase } from './useCases/list-admins.useCase';

// Controllers
import { CreateAdminController } from './controllers/create-admin.controller';
import { UpdateAdminController } from './controllers/update-admin.controller';
import { DeleteAdminController } from './controllers/delete-admin.controller';
import { GetAdminController } from './controllers/get-admin.controller';
import { ChangeAdminPasswordController } from './controllers/change-admin-password.controller';
import { ListAdminsController } from './controllers/list-admins.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Admin,
      AdminPermissionSet,
      AdminAdminPermissionSet,
      AdminPermission,
    ]),
  ],
  controllers: [
    CreateAdminController,
    UpdateAdminController,
    DeleteAdminController,
    GetAdminController,
    ChangeAdminPasswordController,
    ListAdminsController,
  ],
  providers: [
    CreateAdminUseCase,
    UpdateAdminUseCase,
    DeleteAdminUseCase,
    GetAdminUseCase,
    ChangeAdminPasswordUseCase,
    ListAdminsUseCase,
  ],
  exports: [
    CreateAdminUseCase,
    UpdateAdminUseCase,
    DeleteAdminUseCase,
    GetAdminUseCase,
    ChangeAdminPasswordUseCase,
    ListAdminsUseCase,
  ],
})
export class AdminsModule {}
