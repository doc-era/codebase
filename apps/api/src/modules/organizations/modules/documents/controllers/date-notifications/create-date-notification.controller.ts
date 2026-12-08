import {
  Body,
  Controller,
  Param,
  Post,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CreateDateNotificationDto } from '../../dto/create-date-notification.dto';
import { CreateDateNotificationUseCase } from '../../useCases/date-notifications/create-date-notification.useCase';

@ApiTags('Organizations - Documents - Date Notifications')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:docId/dates/:dateId/notifications')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class CreateDateNotificationController {
  constructor(
    private readonly createDateNotificationUseCase: CreateDateNotificationUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('dates.edit')
  @ApiOperation({ summary: 'Criar uma notificação para uma data importante' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('docId') documentId: string,
    @Param('dateId') dateId: string,
    @Body() body: CreateDateNotificationDto,
    @Request() req: any,
  ) {
    return this.createDateNotificationUseCase.execute({
      organizationId,
      documentId,
      dateId,
      notificationValue: body.notificationValue,
      notificationUnit: body.notificationUnit,
      createdByUserId: req.user.id,
    });
  }
}
