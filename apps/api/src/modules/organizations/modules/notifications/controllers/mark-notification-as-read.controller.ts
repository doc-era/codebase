import {
  Controller,
  Patch,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { MarkNotificationAsReadUseCase } from '../useCases/mark-notification-as-read.useCase';
import { GetCurrentMemberUseCase } from '../useCases/get-current-member.useCase';

@ApiTags('Organizations - Notifications')
@ApiBearerAuth()
@Controller('organizations/:orgId/notifications')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class MarkNotificationAsReadController {
  constructor(
    private readonly markNotificationAsReadUseCase: MarkNotificationAsReadUseCase,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  @Patch(':id/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Marcar notificação como lida',
    description: 'Marca uma notificação específica como lida',
  })
  @ApiResponse({
    status: 200,
    description: 'Notificação marcada como lida',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        readAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 403,
    description: 'Sem permissão para modificar esta notificação',
  })
  @ApiResponse({
    status: 404,
    description: 'Notificação não encontrada',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('id') notificationId: string,
    @Request() req: any,
  ) {
    const currentMemberId = await this.getCurrentMemberUseCase.execute({
      userId: req.user.id,
      organizationId,
    });

    return this.markNotificationAsReadUseCase.execute({
      notificationId,
      organizationId,
      currentMemberId,
    });
  }
}
