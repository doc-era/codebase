import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { GetPermissionSetUseCase } from '../useCases/get-permission-set.useCase';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../decorators/require-org-permission.decorator';

@Controller('organizations')
export class GetPermissionSetController {
  constructor(
    private readonly getPermissionSetUseCase: GetPermissionSetUseCase,
  ) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @RequireOrgPermission('permissions.manage')
  @Get(':orgId/permission-sets/:id')
  async handle(
    @Param('orgId') orgId: string,
    @Param('id') permissionSetId: string,
  ) {
    return this.getPermissionSetUseCase.execute({
      organizationId: orgId,
      permissionSetId,
    });
  }
}
