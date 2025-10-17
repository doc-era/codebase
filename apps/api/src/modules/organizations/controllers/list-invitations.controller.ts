import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ListInvitationsUseCase } from '../useCases/list-invitations.useCase';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../decorators/require-org-permission.decorator';
import { InvitationStatus } from '../../../database/models/organization-invitation.model';

@Controller('organizations')
export class ListInvitationsController {
  constructor(
    private readonly listInvitationsUseCase: ListInvitationsUseCase,
  ) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @RequireOrgPermission('members.view')
  @Get(':orgId/invitations')
  async handle(
    @Param('orgId') orgId: string,
    @Query('status') status?: InvitationStatus,
  ) {
    return this.listInvitationsUseCase.execute({
      organizationId: orgId,
      status,
    });
  }
}
