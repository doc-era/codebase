import { Controller, Get, Param, Query, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { GetRecentActivitiesUseCase } from '../../useCases/dashboard/get-recent-activities.useCase';
import { GetRecentActivitiesQueryDto } from '../../dto/dashboard/get-recent-activities-query.dto';

@ApiTags('Organizations - Documents - Dashboard')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/dashboard')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetRecentActivitiesController {
  constructor(
    private readonly getRecentActivitiesUseCase: GetRecentActivitiesUseCase,
  ) {}

  @Get('activities')
  @RequireOrgPermission('documents.view')
  @ApiOperation({ summary: 'Obter atividades recentes' })
  async getActivities(
    @Param('orgId') orgId: string,
    @Query() query: GetRecentActivitiesQueryDto,
    @Req() req: any,
  ) {
    const userId = req.user.id;

    return this.getRecentActivitiesUseCase.execute({
      organizationId: orgId,
      userId,
      limit: query.limit || 10,
      days: query.days || 7,
    });
  }
}
