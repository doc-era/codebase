import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { ListDepartmentExclusiveItemsUseCase } from '../useCases/list-department-exclusive-items.useCase';

@ApiTags('Organizations - Departments')
@ApiBearerAuth()
@Controller('organizations/:orgId/departments')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListDepartmentExclusiveItemsController {
  constructor(private readonly useCase: ListDepartmentExclusiveItemsUseCase) {}

  @Get(':id/exclusive-items')
  @RequireOrgPermission('departments.manage')
  @ApiOperation({
    summary: 'Documentos e pastas restritos somente a este departamento',
    description:
      'Enquanto houver itens, o departamento não pode ser excluído: perderiam a restrição e ficariam visíveis para toda a organização.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('id') departmentId: string,
  ) {
    return this.useCase.execute({ organizationId, departmentId });
  }
}
