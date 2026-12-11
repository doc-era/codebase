import {
  Body,
  Controller,
  Param,
  Post,
  UseGuards,
  HttpCode,
  HttpStatus,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { AssignRoleToMemberUseCase } from '../../useCases/roles/assign-role-to-member.useCase';
import { AssignRolesDto } from '../../dto/roles/assign-roles.dto';
import { requestLocale } from '../../../../../../shared/i18n/request-locale';

@ApiTags('Organizations - Workflows - Roles')
@ApiBearerAuth()
@Controller('organizations/:orgId/members')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class AssignRoleController {
  constructor(
    private readonly assignRoleToMemberUseCase: AssignRoleToMemberUseCase,
  ) {}

  @Post(':memberId/roles')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('roles.assign')
  @ApiOperation({
    summary: 'Atribuir cargos a um membro',
    description:
      'Atribui um ou mais cargos a um membro da organização. Membros podem ter múltiplos cargos.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('memberId') memberId: string,
    @Body() body: AssignRolesDto,
    @Request() req: any,
  ) {
    return this.assignRoleToMemberUseCase.execute({
      organizationId,
      memberId,
      roleIds: body.roleIds,
      assignedByUserId: req.user.id,
      locale: requestLocale(req),
    });
  }
}
