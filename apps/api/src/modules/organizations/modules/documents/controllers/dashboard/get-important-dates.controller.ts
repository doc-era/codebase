import { Controller, Get, Param, Query, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { GetImportantDatesUseCase } from '../../useCases/dashboard/get-important-dates.useCase';
import { GetImportantDatesQueryDto } from '../../dto/dashboard/get-important-dates-query.dto';

@ApiTags('Organizations - Documents - Dashboard')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/dashboard')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetImportantDatesController {
  constructor(
    private readonly getImportantDatesUseCase: GetImportantDatesUseCase,
  ) {}

  @Get('dates')
  @RequireOrgPermission('dates.view')
  @ApiOperation({ summary: 'Obter datas importantes (próximas ou vencidas)' })
  async getDates(
    @Param('orgId') orgId: string,
    @Query() query: GetImportantDatesQueryDto,
    @Req() req: any,
  ) {
    const userId = req.user.id;

    return this.getImportantDatesUseCase.execute({
      organizationId: orgId,
      userId,
      type: query.type || 'all',
      limit: query.limit || 10,
      startDate: query.startDate,
      endDate: query.endDate,
    });
  }
}
