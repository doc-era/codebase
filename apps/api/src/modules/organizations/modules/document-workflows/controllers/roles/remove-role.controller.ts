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
import { RemoveRoleFromMemberUseCase } from '../../useCases/roles/remove-role-from-member.useCase';

@ApiTags('Organizations - Workflows - Roles')
@ApiBearerAuth()
@Controller('organizations/:orgId/members')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class RemoveRoleController {
  constructor(
    private readonly removeRoleFromMemberUseCase: RemoveRoleFromMemberUseCase,
  ) {}

  @Delete(':memberId/roles/:roleId')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('roles.assign')
  @ApiOperation({
    summary: 'Remover cargo de um membro',
    description: 'Remove um cargo de um membro da organização.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('memberId') memberId: string,
    @Param('roleId') roleId: string,
  ) {
    return this.removeRoleFromMemberUseCase.execute({
      organizationId,
      memberId,
      roleId,
    });
  }
}
