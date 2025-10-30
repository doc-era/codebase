import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { ListRolesUseCase } from '../../useCases/roles/list-roles.useCase';

@ApiTags('Organizations - Workflows - Roles')
@ApiBearerAuth()
@Controller('organizations/:orgId/roles')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class ListRolesController {
  constructor(private readonly listRolesUseCase: ListRolesUseCase) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('roles.read')
  @ApiOperation({
    summary: 'Listar cargos organizacionais',
    description:
      'Lista todos os cargos da organização, incluindo cargos do sistema e personalizados.',
  })
  @ApiQuery({
    name: 'includeInactive',
    required: false,
    type: Boolean,
    description: 'Incluir cargos inativos',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.listRolesUseCase.execute({
      organizationId,
      includeInactive: includeInactive === 'true',
    });
  }
}
