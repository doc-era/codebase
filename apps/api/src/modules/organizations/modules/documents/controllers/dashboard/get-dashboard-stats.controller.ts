import { Controller, Get, Param, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { GetDashboardStatsUseCase } from '../../useCases/dashboard/get-dashboard-stats.useCase';

@ApiTags('Organizations - Documents - Dashboard')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/dashboard')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetDashboardStatsController {
  constructor(
    private readonly getDashboardStatsUseCase: GetDashboardStatsUseCase,
  ) {}

  @Get('stats')
  @RequireOrgPermission('documents.view')
  @ApiOperation({ summary: 'Obter estatísticas do dashboard' })
  async getStats(@Param('orgId') orgId: string, @Req() req: any) {
    const userId = req.user.id;

    return this.getDashboardStatsUseCase.execute({
      organizationId: orgId,
      userId,
    });
  }
}
