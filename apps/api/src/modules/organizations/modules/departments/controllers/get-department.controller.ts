import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { GetDepartmentUseCase } from '../useCases/get-department.useCase';

@ApiTags('Organizations - Departments')
@ApiBearerAuth()
@Controller('organizations/:orgId/departments')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetDepartmentController {
  constructor(private readonly getDepartmentUseCase: GetDepartmentUseCase) {}

  @Get(':id')
  @RequireOrgPermission('settings.view')
  @ApiOperation({ summary: 'Obter detalhes de um departamento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('id') departmentId: string,
  ) {
    return this.getDepartmentUseCase.execute({
      organizationId,
      departmentId,
    });
  }
}



