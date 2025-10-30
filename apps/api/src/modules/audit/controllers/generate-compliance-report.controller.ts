import {
  Controller,
  Post,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../organizations/guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../organizations/decorators/require-org-permission.decorator';
import { GenerateComplianceReportUseCase } from '../useCases/generate-compliance-report.useCase';

class GenerateComplianceReportDto {
  standard: 'lgpd' | 'iso27001' | 'soc2';
  dateFrom: string;
  dateTo: string;
  targetUserId?: string; // For LGPD reports
}

@ApiTags('Organizations - Audit')
@ApiBearerAuth()
@Controller('organizations/:orgId/audit/compliance')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GenerateComplianceReportController {
  constructor(
    private readonly generateComplianceReportUseCase: GenerateComplianceReportUseCase,
  ) {}

  @Post('reports')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('audit.view')
  @ApiOperation({
    summary: 'Gerar relatório de compliance',
    description:
      'Gera relatórios formatados para LGPD, ISO 27001 ou SOC 2 com base nos logs de auditoria',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: GenerateComplianceReportDto,
  ) {
    return this.generateComplianceReportUseCase.execute({
      organizationId,
      standard: body.standard,
      dateFrom: new Date(body.dateFrom),
      dateTo: new Date(body.dateTo),
      targetUserId: body.targetUserId,
    });
  }
}

