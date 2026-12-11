import {
  Controller,
  Delete,
  Param,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { DeleteRoleUseCase } from '../../useCases/roles/delete-role.useCase';
import { requestLocale } from '../../../../../../shared/i18n/request-locale';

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
    description: 'Exclui (desativa) um cargo personalizado.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('roleId') roleId: string,
    @Req() req: Request,
  ) {
    return this.deleteRoleUseCase.execute({
      organizationId,
      roleId,
      locale: requestLocale(req),
    });
  }
}
