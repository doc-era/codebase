import {
  Controller,
  Post,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiProperty,
} from '@nestjs/swagger';
import { IsEnum, IsDateString, IsOptional, IsString } from 'class-validator';
import type { Request } from 'express';
import { requestLocale } from '../../../shared/i18n/request-locale';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../organizations/guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../organizations/decorators/require-org-permission.decorator';
import { GenerateComplianceReportUseCase } from '../useCases/generate-compliance-report.useCase';
import { AllowWhenReadOnly } from '../../organizations/decorators/allow-when-read-only.decorator';

class GenerateComplianceReportDto {
  @ApiProperty({ enum: ['lgpd', 'iso27001', 'soc2'] })
  @IsEnum(['lgpd', 'iso27001', 'soc2'])
  standard: 'lgpd' | 'iso27001' | 'soc2';

  @ApiProperty()
  @IsDateString()
  dateFrom: string;

  @ApiProperty()
  @IsDateString()
  dateTo: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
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

  @AllowWhenReadOnly('read: builds a report from existing data, stores nothing')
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
    @Req() req: Request,
  ) {
    return this.generateComplianceReportUseCase.execute({
      organizationId,
      standard: body.standard,
      dateFrom: new Date(body.dateFrom),
      dateTo: new Date(body.dateTo),
      targetUserId: body.targetUserId,
      locale: requestLocale(req),
    });
  }
}
