import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { GetNotificationUseCase } from '../useCases/get-notification.useCase';
import { CurrentMember } from '../../../decorators/current-member.decorator';
import OrganizationMember from '../../../../../database/models/organization-member.model';

@ApiTags('Organizations - Notifications')
@ApiBearerAuth()
@Controller('organizations/:orgId/notifications')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetNotificationController {
  constructor(
    private readonly getNotificationUseCase: GetNotificationUseCase,
  ) {}

  @Get(':id')
  @ApiOperation({
    summary: 'Obter detalhes de uma notificação',
    description: 'Retorna os detalhes completos de uma notificação específica',
  })
  @ApiResponse({
    status: 200,
    description: 'Notificação retornada com sucesso',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 403,
    description: 'Sem permissão para acessar esta notificação',
  })
  @ApiResponse({
    status: 404,
    description: 'Notificação não encontrada',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('id') notificationId: string,
    @CurrentMember() member: OrganizationMember,
  ) {
    const currentMemberId = member.id;

    return this.getNotificationUseCase.execute({
      notificationId,
      organizationId,
      currentMemberId,
    });
  }
}
