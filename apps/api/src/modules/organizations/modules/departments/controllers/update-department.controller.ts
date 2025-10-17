import { Body, Controller, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { UpdateDepartmentDto } from '../dto/update-department.dto';
import { UpdateDepartmentUseCase } from '../useCases/update-department.useCase';

@ApiTags('Organizations - Departments')
@ApiBearerAuth()
@Controller('organizations/:orgId/departments')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class UpdateDepartmentController {
  constructor(
    private readonly updateDepartmentUseCase: UpdateDepartmentUseCase,
  ) {}

  @Patch(':id')
  @RequireOrgPermission('departments.manage')
  @ApiOperation({ summary: 'Atualizar um departamento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('id') departmentId: string,
    @Body() body: UpdateDepartmentDto,
  ) {
    return this.updateDepartmentUseCase.execute({
      organizationId,
      departmentId,
      name: body.name,
      description: body.description,
    });
  }
}
