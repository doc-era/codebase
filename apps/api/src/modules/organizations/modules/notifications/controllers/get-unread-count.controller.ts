import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { GetUnreadCountUseCase } from '../useCases/get-unread-count.useCase';
import { CurrentMember } from '../../../decorators/current-member.decorator';
import OrganizationMember from '../../../../../database/models/organization-member.model';

@ApiTags('Organizations - Notifications')
@ApiBearerAuth()
@Controller('organizations/:orgId/notifications')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetUnreadCountController {
  constructor(private readonly getUnreadCountUseCase: GetUnreadCountUseCase) {}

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
  async handle(
    @Param('orgId') organizationId: string,
    @CurrentMember() member: OrganizationMember,
  ) {
    const currentMemberId = member.id;

    return this.getUnreadCountUseCase.execute({
      organizationId,
      currentMemberId,
    });
  }
}
