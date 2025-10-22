import {
  Controller,
  Patch,
  Body,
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
import { MarkAsReadDto } from '../dto/mark-as-read.dto';
import { MarkNotificationsAsReadUseCase } from '../useCases/mark-notifications-as-read.useCase';
import { GetCurrentMemberUseCase } from '../useCases/get-current-member.useCase';

@ApiTags('Organizations - Notifications')
@ApiBearerAuth()
@Controller('organizations/:orgId/notifications')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class MarkNotificationsAsReadController {
  constructor(
    private readonly markNotificationsAsReadUseCase: MarkNotificationsAsReadUseCase,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  @Patch('mark-read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Marcar múltiplas notificações como lidas',
    description:
      'Marca múltiplas notificações como lidas em uma única operação',
  })
  @ApiResponse({
    status: 200,
    description: 'Notificações marcadas como lidas',
    schema: {
      type: 'object',
      properties: {
        updatedCount: { type: 'number', example: 3 },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: MarkAsReadDto,
    @Request() req: any,
  ) {
    const currentMemberId = await this.getCurrentMemberUseCase.execute({
      userId: req.user.id,
      organizationId,
    });

    if (!body.notificationIds || body.notificationIds.length === 0) {
      return { updatedCount: 0 };
    }

    return this.markNotificationsAsReadUseCase.execute({
      notificationIds: body.notificationIds,
      organizationId,
      currentMemberId,
    });
  }
}
