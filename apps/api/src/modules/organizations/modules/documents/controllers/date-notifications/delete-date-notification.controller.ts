import { Controller, Delete, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { DeleteDateNotificationUseCase } from '../../useCases/date-notifications/delete-date-notification.useCase';

@ApiTags('Organizations - Documents - Date Notifications')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:docId/dates/:dateId/notifications')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class DeleteDateNotificationController {
  constructor(
    private readonly deleteDateNotificationUseCase: DeleteDateNotificationUseCase,
  ) {}

  @Delete(':notificationId')
  @RequireOrgPermission('dates.edit')
  @ApiOperation({ summary: 'Deletar uma notificação' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('docId') documentId: string,
    @Param('dateId') dateId: string,
    @Param('notificationId') notificationId: string,
  ) {
    return this.deleteDateNotificationUseCase.execute({
      organizationId,
      documentId,
      dateId,
      notificationId,
    });
  }
}
