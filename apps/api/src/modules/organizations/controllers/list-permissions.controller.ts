import { Controller, Get, UseGuards } from '@nestjs/common';
import { ListPermissionsUseCase } from '../useCases/list-permissions.useCase';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';

@Controller('organizations')
export class ListPermissionsController {
  constructor(
    private readonly listPermissionsUseCase: ListPermissionsUseCase,
  ) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @Get(':orgId/permissions')
  async handle() {
    return this.listPermissionsUseCase.execute({});
  }
}
