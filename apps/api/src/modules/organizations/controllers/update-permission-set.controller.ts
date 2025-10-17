import { Controller, Patch, Param, Body, UseGuards } from '@nestjs/common';
import { UpdatePermissionSetUseCase } from '../useCases/update-permission-set.useCase';
import { UpdatePermissionSetDto } from '../dto/update-permission-set.dto';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../decorators/require-org-permission.decorator';

@Controller('organizations')
export class UpdatePermissionSetController {
  constructor(
    private readonly updatePermissionSetUseCase: UpdatePermissionSetUseCase,
  ) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @RequireOrgPermission('permissions.manage')
  @Patch(':orgId/permission-sets/:id')
  async handle(
    @Param('orgId') orgId: string,
    @Param('id') permissionSetId: string,
    @Body() dto: UpdatePermissionSetDto,
  ) {
    return this.updatePermissionSetUseCase.execute({
      organizationId: orgId,
      permissionSetId,
      name: dto.name,
      description: dto.description,
      permissionIds: dto.permissionIds,
    });
  }
}
