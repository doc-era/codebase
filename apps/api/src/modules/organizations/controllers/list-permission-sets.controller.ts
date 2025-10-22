import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ListPermissionSetsUseCase } from '../useCases/list-permission-sets.useCase';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';

@Controller('organizations')
export class ListPermissionSetsController {
  constructor(
    private readonly listPermissionSetsUseCase: ListPermissionSetsUseCase,
  ) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @Get(':orgId/permission-sets')
  async handle(@Param('orgId') orgId: string) {
    return this.listPermissionSetsUseCase.execute({
      organizationId: orgId,
    });
  }
}
