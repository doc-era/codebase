import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ListPermissionSetsUseCase } from '../useCases/list-permission-sets.useCase';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../decorators/require-org-permission.decorator';

@Controller('organizations')
export class ListPermissionSetsController {
  constructor(
    private readonly listPermissionSetsUseCase: ListPermissionSetsUseCase,
  ) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @RequireOrgPermission('permissions.manage')
  @Get(':orgId/permission-sets')
  async handle(@Param('orgId') orgId: string) {
    return this.listPermissionSetsUseCase.execute({
      organizationId: orgId,
    });
  }
}
