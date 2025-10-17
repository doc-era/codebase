import { Controller, Get, Param } from '@nestjs/common';
import { GetInvitationByTokenUseCase } from '../useCases/get-invitation-by-token.useCase';

@Controller('organizations/invitations')
export class GetInvitationController {
  constructor(
    private readonly getInvitationByTokenUseCase: GetInvitationByTokenUseCase,
  ) {}

  @Get(':token')
  async handle(@Param('token') token: string) {
    return this.getInvitationByTokenUseCase.execute({ token });
  }
}
