import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { ListDateNotificationsUseCase } from '../../useCases/date-notifications/list-date-notifications.useCase';

@ApiTags('Organizations - Documents - Date Notifications')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:docId/dates/:dateId/notifications')
@UseGuards(JwtAuthGuard)
export class ListDateNotificationsController {
  constructor(
    private readonly listDateNotificationsUseCase: ListDateNotificationsUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Listar notificações de uma data importante' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('docId') documentId: string,
    @Param('dateId') dateId: string,
  ) {
    return this.listDateNotificationsUseCase.execute({
      organizationId,
      documentId,
      dateId,
    });
  }
}
