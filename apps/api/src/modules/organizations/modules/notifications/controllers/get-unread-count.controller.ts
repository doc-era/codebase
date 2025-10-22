import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { GetUnreadCountUseCase } from '../useCases/get-unread-count.useCase';
import { GetCurrentMemberUseCase } from '../useCases/get-current-member.useCase';

@ApiTags('Organizations - Notifications')
@ApiBearerAuth()
@Controller('organizations/:orgId/notifications')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetUnreadCountController {
  constructor(
    private readonly getUnreadCountUseCase: GetUnreadCountUseCase,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  @Get('unread-count')
  @ApiOperation({
    summary: 'Obter contagem de notificações não lidas',
    description: 'Retorna o número de notificações não lidas do membro',
  })
  @ApiResponse({
    status: 200,
    description: 'Contagem retornada com sucesso',
    schema: {
      type: 'object',
      properties: {
        count: { type: 'number', example: 5 },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  async handle(@Param('orgId') organizationId: string, @Request() req: any) {
    const currentMemberId = await this.getCurrentMemberUseCase.execute({
      userId: req.user.id,
      organizationId,
    });

    return this.getUnreadCountUseCase.execute({
      organizationId,
      currentMemberId,
    });
  }
}
