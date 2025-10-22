import {
  Controller,
  Post,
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
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CreateNotificationDto } from '../dto/create-notification.dto';
import { CreateNotificationUseCase } from '../useCases/create-notification.useCase';
import { GetCurrentMemberUseCase } from '../useCases/get-current-member.useCase';

@ApiTags('Organizations - Notifications')
@ApiBearerAuth()
@Controller('organizations/:orgId/notifications')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class CreateNotificationController {
  constructor(
    private readonly createNotificationUseCase: CreateNotificationUseCase,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequireOrgPermission('notifications.create')
  @ApiOperation({
    summary: 'Criar uma nova notificação',
    description:
      'Cria uma notificação para um membro da organização. Requer permissão notifications.create.',
  })
  @ApiResponse({
    status: 201,
    description: 'Notificação criada com sucesso',
  })
  @ApiResponse({
    status: 400,
    description: 'Dados inválidos',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 403,
    description: 'Sem permissão para criar notificações',
  })
  @ApiResponse({
    status: 404,
    description: 'Membro destinatário não encontrado',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: CreateNotificationDto,
    @Request() req: any,
  ) {
    const sentByMemberId = await this.getCurrentMemberUseCase.execute({
      userId: req.user.id,
      organizationId,
    });

    return this.createNotificationUseCase.execute({
      organizationId,
      ...body,
      sentByMemberId,
    });
  }
}
