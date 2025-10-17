import { Controller, Get, UseGuards } from '@nestjs/common';
import { ListPermissionsUseCase } from '../useCases/list-permissions.useCase';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../decorators/require-org-permission.decorator';

@Controller('organizations')
export class ListPermissionsController {
  constructor(
    private readonly listPermissionsUseCase: ListPermissionsUseCase,
  ) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @RequireOrgPermission('permissions.manage')
  @Get(':orgId/permissions')
  async handle() {
    return this.listPermissionsUseCase.execute({});
  }
}
