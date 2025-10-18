import { Controller, Delete, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { DeleteDepartmentUseCase } from '../useCases/delete-department.useCase';

@ApiTags('Organizations - Departments')
@ApiBearerAuth()
@Controller('organizations/:orgId/departments')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class DeleteDepartmentController {
  constructor(
    private readonly deleteDepartmentUseCase: DeleteDepartmentUseCase,
  ) {}

  @Delete(':id')
  @RequireOrgPermission('departments.manage')
  @ApiOperation({ summary: 'Deletar um departamento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('id') departmentId: string,
  ) {
    return this.deleteDepartmentUseCase.execute({
      organizationId,
      departmentId,
    });
  }
}



