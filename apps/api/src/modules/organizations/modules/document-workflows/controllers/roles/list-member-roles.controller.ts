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
import { ListMemberRolesUseCase } from '../../useCases/roles/list-member-roles.useCase';

@ApiTags('Organizations - Workflows - Roles')
@ApiBearerAuth()
@Controller('organizations/:orgId/members')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class ListMemberRolesController {
  constructor(
    private readonly listMemberRolesUseCase: ListMemberRolesUseCase,
  ) {}

  @Get(':memberId/roles')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('roles.read')
  @ApiOperation({
    summary: 'Listar cargos de um membro',
    description: 'Lista todos os cargos atribuídos a um membro específico.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('memberId') memberId: string,
  ) {
    return this.listMemberRolesUseCase.execute({
      organizationId,
      memberId,
    });
  }
}
