import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ListMembersUseCase } from '../useCases/list-members.useCase';
import { ListMembersQueryDto } from '../dto/list-members-query.dto';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../decorators/require-org-permission.decorator';

@Controller('organizations')
export class ListMembersController {
  constructor(private readonly listMembersUseCase: ListMembersUseCase) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @RequireOrgPermission('members.view')
  @Get(':orgId/members')
  async handle(
    @Param('orgId') orgId: string,
    @Query() query: ListMembersQueryDto,
  ) {
    return this.listMembersUseCase.execute({
      organizationId: orgId,
      ...query,
    });
  }
}
