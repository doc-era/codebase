import { Body, Controller, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { UpdateDateNotificationDto } from '../../dto/update-date-notification.dto';
import { UpdateDateNotificationUseCase } from '../../useCases/date-notifications/update-date-notification.useCase';

@ApiTags('Organizations - Documents - Date Notifications')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:docId/dates/:dateId/notifications')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class UpdateDateNotificationController {
  constructor(
    private readonly updateDateNotificationUseCase: UpdateDateNotificationUseCase,
  ) {}

  @Patch(':notificationId')
  @RequireOrgPermission('dates.edit')
  @ApiOperation({ summary: 'Atualizar uma notificação' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('docId') documentId: string,
    @Param('dateId') dateId: string,
    @Param('notificationId') notificationId: string,
    @Body() body: UpdateDateNotificationDto,
  ) {
    return this.updateDateNotificationUseCase.execute({
      organizationId,
      documentId,
      dateId,
      notificationId,
      notificationValue: body.notificationValue,
      notificationUnit: body.notificationUnit,
    });
  }
}
