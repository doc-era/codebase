import {
  Controller,
  Patch,
  Param,
  UseGuards,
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
import { CurrentMember } from '../../../decorators/current-member.decorator';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { AllowWhenReadOnly } from '../../../decorators/allow-when-read-only.decorator';

@ApiTags('Organizations - Notifications')
@ApiBearerAuth()
@Controller('organizations/:orgId/notifications')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class MarkNotificationAsReadController {
  constructor(
    private readonly markNotificationAsReadUseCase: MarkNotificationAsReadUseCase,
  ) {}

  @AllowWhenReadOnly('member: reading own notifications')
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
    @CurrentMember() member: OrganizationMember,
  ) {
    const currentMemberId = member.id;

    return this.markNotificationAsReadUseCase.execute({
      notificationId,
      organizationId,
      currentMemberId,
    });
  }
}
