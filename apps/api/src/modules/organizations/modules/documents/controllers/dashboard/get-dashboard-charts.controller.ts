import { Controller, Get, Param, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { GetDashboardChartsUseCase } from '../../useCases/dashboard/get-dashboard-charts.useCase';

@ApiTags('Organizations - Documents - Dashboard')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/dashboard')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetDashboardChartsController {
  constructor(
    private readonly getDashboardChartsUseCase: GetDashboardChartsUseCase,
  ) {}

  @Get('charts')
  @RequireOrgPermission('documents.view')
  @ApiOperation({ summary: 'Obter dados para gráficos do dashboard' })
  async getCharts(@Param('orgId') orgId: string, @Req() req: any) {
    const userId = req.user.id;

    return this.getDashboardChartsUseCase.execute({
      organizationId: orgId,
      userId,
    });
  }
}
