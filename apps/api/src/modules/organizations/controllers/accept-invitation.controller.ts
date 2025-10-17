import { Controller, Post, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { AcceptInvitationUseCase } from '../useCases/accept-invitation.useCase';
import { GetUser } from '../../users/modules/auth/decorators/get-user.decorator';

@Controller('organizations/invitations')
export class AcceptInvitationController {
  constructor(
    private readonly acceptInvitationUseCase: AcceptInvitationUseCase,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post(':token/accept')
  async handle(@Param('token') token: string, @GetUser('id') userId: string) {
    return this.acceptInvitationUseCase.execute({
      token,
      userId,
    });
  }
}
