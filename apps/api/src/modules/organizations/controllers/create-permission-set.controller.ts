import { Controller, Post, Param, Body, UseGuards } from '@nestjs/common';
import { CreatePermissionSetUseCase } from '../useCases/create-permission-set.useCase';
import { CreatePermissionSetDto } from '../dto/create-permission-set.dto';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../decorators/require-org-permission.decorator';

@Controller('organizations')
export class CreatePermissionSetController {
  constructor(
    private readonly createPermissionSetUseCase: CreatePermissionSetUseCase,
  ) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @RequireOrgPermission('permissions.manage')
  @Post(':orgId/permission-sets')
  async handle(
    @Param('orgId') orgId: string,
    @Body() dto: CreatePermissionSetDto,
  ) {
    return this.createPermissionSetUseCase.execute({
      organizationId: orgId,
      name: dto.name,
      description: dto.description,
      permissionIds: dto.permissionIds,
    });
  }
}
