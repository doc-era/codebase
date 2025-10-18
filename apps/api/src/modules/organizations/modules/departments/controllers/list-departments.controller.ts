import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { ListDepartmentsQueryDto } from '../dto/list-departments-query.dto';
import { ListDepartmentsUseCase } from '../useCases/list-departments.useCase';

@ApiTags('Organizations - Departments')
@ApiBearerAuth()
@Controller('organizations/:orgId/departments')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListDepartmentsController {
  constructor(
    private readonly listDepartmentsUseCase: ListDepartmentsUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('settings.view')
  @ApiOperation({ summary: 'Listar departamentos da organização' })
  async handle(
    @Param('orgId') organizationId: string,
    @Query() query: ListDepartmentsQueryDto,
  ) {
    return this.listDepartmentsUseCase.execute({
      organizationId,
      page: query.page,
      limit: query.limit,
      search: query.search,
    });
  }
}



