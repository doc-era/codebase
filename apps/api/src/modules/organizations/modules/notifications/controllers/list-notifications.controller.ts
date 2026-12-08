import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { ListNotificationsDto } from '../dto/list-notifications.dto';
import { ListNotificationsUseCase } from '../useCases/list-notifications.useCase';
import { CurrentMember } from '../../../decorators/current-member.decorator';
import OrganizationMember from '../../../../../database/models/organization-member.model';

@ApiTags('Organizations - Notifications')
@ApiBearerAuth()
@Controller('organizations/:orgId/notifications')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListNotificationsController {
  constructor(
    private readonly listNotificationsUseCase: ListNotificationsUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Listar notificações',
    description:
      'Lista as notificações do membro autenticado com paginação e filtros',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de notificações retornada com sucesso',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Query() query: ListNotificationsDto,
    @CurrentMember() member: OrganizationMember,
  ) {
    const currentMemberId = member.id;

    return this.listNotificationsUseCase.execute({
      organizationId,
      currentMemberId,
      ...query,
    });
  }
}
