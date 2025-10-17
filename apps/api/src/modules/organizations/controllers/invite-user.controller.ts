import { Controller, Post, Param, Body, UseGuards } from '@nestjs/common';
import { InviteUserUseCase } from '../useCases/invite-user.useCase';
import { InviteUserDto } from '../dto/invite-user.dto';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../decorators/require-org-permission.decorator';
import { GetUser } from '../../users/modules/auth/decorators/get-user.decorator';

@Controller('organizations')
export class InviteUserController {
  constructor(private readonly inviteUserUseCase: InviteUserUseCase) {}

  @UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
  @RequireOrgPermission('members.invite')
  @Post(':orgId/invitations')
  async handle(
    @Param('orgId') orgId: string,
    @Body() dto: InviteUserDto,
    @GetUser('id') userId: string,
  ) {
    return this.inviteUserUseCase.execute({
      organizationId: orgId,
      email: dto.email,
      invitedBy: userId,
      permissionSetId: dto.permissionSetId,
    });
  }
}
