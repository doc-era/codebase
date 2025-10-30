import {
  Controller,
  Get,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { ListMembersByRoleUseCase } from '../../useCases/roles/list-members-by-role.useCase';

@ApiTags('Organizations - Workflows - Roles')
@ApiBearerAuth()
@Controller('organizations/:orgId/roles')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class ListMembersByRoleController {
  constructor(
    private readonly listMembersByRoleUseCase: ListMembersByRoleUseCase,
  ) {}

  @Get(':roleId/members')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('roles.read')
  @ApiOperation({
    summary: 'Listar membros por cargo',
    description: 'Lista todos os membros que possuem um cargo específico.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('roleId') roleId: string,
  ) {
    return this.listMembersByRoleUseCase.execute({
      organizationId,
      roleId,
    });
  }
}
