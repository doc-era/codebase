import { Controller, Delete, Param, UseGuards } from '@nestjs/common';
import { DeletePermissionSetUseCase } from '../useCases/delete-permission-set.useCase';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../decorators/require-org-permission.decorator';

@Controller('organizations')
export class DeletePermissionSetController {
  constructor(
    private readonly deletePermissionSetUseCase: DeletePermissionSetUseCase,
  ) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @RequireOrgPermission('permissions.manage')
  @Delete(':orgId/permission-sets/:id')
  async handle(
    @Param('orgId') orgId: string,
    @Param('id') permissionSetId: string,
  ) {
    return this.deletePermissionSetUseCase.execute({
      organizationId: orgId,
      permissionSetId,
    });
  }
}
