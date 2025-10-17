import { Controller, Delete, Param, UseGuards } from '@nestjs/common';
import { CancelInvitationUseCase } from '../useCases/cancel-invitation.useCase';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../decorators/require-org-permission.decorator';
import { GetUser } from '../../users/modules/auth/decorators/get-user.decorator';

@Controller('organizations')
export class CancelInvitationController {
  constructor(
    private readonly cancelInvitationUseCase: CancelInvitationUseCase,
  ) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @RequireOrgPermission('members.invite')
  @Delete(':orgId/invitations/:id')
  async handle(
    @Param('orgId') orgId: string,
    @Param('id') invitationId: string,
    @GetUser('id') userId: string,
  ) {
    return this.cancelInvitationUseCase.execute({
      invitationId,
      userId,
      organizationId: orgId,
    });
  }
}
