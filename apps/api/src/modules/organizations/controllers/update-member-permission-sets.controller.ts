import { Controller, Patch, Param, Body, UseGuards } from '@nestjs/common';
import { UpdateMemberPermissionSetsUseCase } from '../useCases/update-member-permission-sets.useCase';
import { UpdateMemberPermissionSetsDto } from '../dto/update-member-permission-sets.dto';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../decorators/require-org-permission.decorator';

@Controller('organizations')
export class UpdateMemberPermissionSetsController {
  constructor(
    private readonly updateMemberPermissionSetsUseCase: UpdateMemberPermissionSetsUseCase,
  ) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @RequireOrgPermission('members.edit')
  @Patch(':orgId/members/:memberId/permission-sets')
  async handle(
    @Param('orgId') orgId: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateMemberPermissionSetsDto,
  ) {
    return this.updateMemberPermissionSetsUseCase.execute({
      organizationId: orgId,
      memberId,
      permissionSetIds: dto.permissionSetIds,
    });
  }
}
