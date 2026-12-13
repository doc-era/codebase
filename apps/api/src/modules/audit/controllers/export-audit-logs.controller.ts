import {
  Controller,
  Post,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiProperty,
} from '@nestjs/swagger';
import { IsOptional, IsString, IsEnum, IsDateString } from 'class-validator';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../organizations/guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../organizations/decorators/require-org-permission.decorator';
import { ExportAuditLogsUseCase } from '../useCases/export-audit-logs.useCase';
import {
  AuditSeverity,
  ResourceType,
} from '../../../database/models/audit-log.model';
import { AuditAction } from '../../../database/enums/audit-action.enum';
import { requestLocale } from '../../../shared/i18n/request-locale';
import { AllowWhenReadOnly } from '../../organizations/decorators/allow-when-read-only.decorator';

class ExportAuditLogsDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiProperty({
    required: false,
    enum: [
      'create',
      'edit',
      'delete',
      'view',
      'download',
      'share',
      'approve',
      'reject',
      'delegate',
      'update_permissions',
      'add',
      'remove',
    ],
  })
  @IsOptional()
  @IsEnum([
    'create',
    'edit',
    'delete',
    'view',
    'download',
    'share',
    'approve',
    'reject',
    'delegate',
    'update_permissions',
    'add',
    'remove',
  ])
  action?: AuditAction;

  @ApiProperty({
    required: false,
    enum: [
      'document',
      'folder',
      'user',
      'organization',
      'approval',
      'permission_set',
      'role',
      'department',
    ],
  })
  @IsOptional()
  @IsEnum([
    'document',
    'folder',
    'user',
    'organization',
    'approval',
    'permission_set',
    'role',
    'department',
  ])
  resourceType?: ResourceType;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  memberId?: string;

  @ApiProperty({ required: false, enum: ['info', 'warning', 'critical'] })
  @IsOptional()
  @IsEnum(['info', 'warning', 'critical'])
  severity?: AuditSeverity;

  @ApiProperty({ enum: ['json', 'csv'] })
  @IsEnum(['json', 'csv'])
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

  @AllowWhenReadOnly('read: exports existing audit logs')
  @Post('export')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('audit.export')
  @ApiOperation({
    summary: 'Exportar logs de auditoria',
    description:
      'Exporta logs de auditoria em formato JSON ou CSV com hash SHA-256 para verificação de integridade',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: ExportAuditLogsDto,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    // Same JSON body as before ({ data, hash, format, generatedAt,
    // recordCount }), streamed so large exports are never held in memory.
    const auditExport = await this.exportAuditLogsUseCase.open({
      organizationId,
      dateFrom: body.dateFrom ? new Date(body.dateFrom) : undefined,
      dateTo: body.dateTo ? new Date(body.dateTo) : undefined,
      action: body.action,
      resourceType: body.resourceType,
      memberId: body.memberId,
      severity: body.severity,
      format: body.format,
      locale: requestLocale(req),
    });
    try {
      res.status(HttpStatus.OK);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      await pipeline(Readable.from(auditExport.body()), res);
    } finally {
      await auditExport.close();
    }
  }
}
