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
import { ExportAuditLogsUseCase } from '../useCases/export-audit-logs.useCase';
import { AuditAction, AuditSeverity, ResourceType } from '../../../database/models/audit-log.model';

class ExportAuditLogsDto {
  dateFrom?: string;
  dateTo?: string;
  action?: AuditAction;
  resourceType?: ResourceType;
  memberId?: string;
  severity?: AuditSeverity;
  format: 'json' | 'csv';
}

@ApiTags('Organizations - Audit')
@ApiBearerAuth()
@Controller('organizations/:orgId/audit/logs')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ExportAuditLogsController {
  constructor(
    private readonly exportAuditLogsUseCase: ExportAuditLogsUseCase,
  ) {}

  @Post('export')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('audit.export')
  @ApiOperation({
    summary: 'Exportar logs de auditoria',
    description: 'Exporta logs de auditoria em formato JSON ou CSV com hash SHA-256 para verificação de integridade',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: ExportAuditLogsDto,
  ) {
    return this.exportAuditLogsUseCase.execute({
      organizationId,
      dateFrom: body.dateFrom ? new Date(body.dateFrom) : undefined,
      dateTo: body.dateTo ? new Date(body.dateTo) : undefined,
      action: body.action,
      resourceType: body.resourceType,
      memberId: body.memberId,
      severity: body.severity,
      format: body.format,
    });
  }
}

