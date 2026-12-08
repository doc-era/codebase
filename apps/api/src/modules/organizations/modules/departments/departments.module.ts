import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import OrganizationDepartment from '../../../../database/models/organization-department.model';
import OrganizationMemberDepartment from '../../../../database/models/organization-member-department.model';
import Organization from '../../../../database/models/organization.model';
import OrganizationMember from '../../../../database/models/organization-member.model';

// Use Cases
import { CreateDepartmentUseCase } from './useCases/create-department.useCase';
import { ListDepartmentsUseCase } from './useCases/list-departments.useCase';
import { GetDepartmentUseCase } from './useCases/get-department.useCase';
import { UpdateDepartmentUseCase } from './useCases/update-department.useCase';
import { DeleteDepartmentUseCase } from './useCases/delete-department.useCase';
import { ListDepartmentExclusiveItemsUseCase } from './useCases/list-department-exclusive-items.useCase';
import { ListDepartmentExclusiveItemsController } from './controllers/list-department-exclusive-items.controller';
import { AssignMemberDepartmentsUseCase } from './useCases/assign-member-departments.useCase';
import { InitializeOrganizationDepartmentsUseCase } from './useCases/initialize-organization-departments.useCase';
import { GetCurrentMemberDepartmentsUseCase } from './useCases/get-current-member-departments.useCase';

// Controllers
import { CreateDepartmentController } from './controllers/create-department.controller';
import { ListDepartmentsController } from './controllers/list-departments.controller';
import { GetDepartmentController } from './controllers/get-department.controller';
import { UpdateDepartmentController } from './controllers/update-department.controller';
import { DeleteDepartmentController } from './controllers/delete-department.controller';
import { AssignMemberDepartmentsController } from './controllers/assign-member-departments.controller';
import { GetCurrentMemberDepartmentsController } from './controllers/get-current-member-departments.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      OrganizationDepartment,
      OrganizationMemberDepartment,
      Organization,
      OrganizationMember,
    ]),
  ],
  controllers: [
    CreateDepartmentController,
    ListDepartmentsController,
    GetDepartmentController,
    UpdateDepartmentController,
    DeleteDepartmentController,
    ListDepartmentExclusiveItemsController,
    AssignMemberDepartmentsController,
    GetCurrentMemberDepartmentsController,
  ],
  providers: [
    CreateDepartmentUseCase,
    ListDepartmentsUseCase,
    GetDepartmentUseCase,
    UpdateDepartmentUseCase,
    DeleteDepartmentUseCase,
    ListDepartmentExclusiveItemsUseCase,
    AssignMemberDepartmentsUseCase,
    InitializeOrganizationDepartmentsUseCase,
    GetCurrentMemberDepartmentsUseCase,
  ],
  exports: [InitializeOrganizationDepartmentsUseCase],
})
export class DepartmentsModule {}
