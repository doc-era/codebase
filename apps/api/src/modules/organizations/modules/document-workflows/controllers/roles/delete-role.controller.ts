import {
  Controller,
  Delete,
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
import { DeleteRoleUseCase } from '../../useCases/roles/delete-role.useCase';

@ApiTags('Organizations - Workflows - Roles')
@ApiBearerAuth()
@Controller('organizations/:orgId/roles')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class DeleteRoleController {
  constructor(private readonly deleteRoleUseCase: DeleteRoleUseCase) {}

  @Delete(':roleId')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('roles.delete')
  @ApiOperation({
    summary: 'Excluir cargo organizacional',
    description:
      'Exclui (desativa) um cargo personalizado. Cargos do sistema não podem ser excluídos. Cargos em uso em políticas não podem ser removidos.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('roleId') roleId: string,
  ) {
    return this.deleteRoleUseCase.execute({
      organizationId,
      roleId,
    });
  }
}
