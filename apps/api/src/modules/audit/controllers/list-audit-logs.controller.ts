import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../organizations/guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../organizations/decorators/require-org-permission.decorator';
import { ListAuditLogsUseCase } from '../useCases/list-audit-logs.useCase';
import {
  AuditSeverity,
  ResourceType,
} from '../../../database/models/audit-log.model';
import { AuditAction } from '../../../database/enums/audit-action.enum';

@ApiTags('Organizations - Audit')
@ApiBearerAuth()
@Controller('organizations/:orgId/audit/logs')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListAuditLogsController {
  constructor(private readonly listAuditLogsUseCase: ListAuditLogsUseCase) {}

  @Get()
  @RequireOrgPermission('audit.view')
  @ApiOperation({ summary: 'Listar logs de auditoria' })
  @ApiQuery({
    name: 'dateFrom',
    required: false,
    description: 'Data inicial do filtro',
  })
  @ApiQuery({
    name: 'dateTo',
    required: false,
    description: 'Data final do filtro',
  })
  @ApiQuery({
    name: 'action',
    required: false,
    description: 'Filtrar por tipo de ação',
    enum: [
      'view',
      'download',
      'print',
      'edit',
      'delete',
      'create',
      'share',
      'approve',
      'reject',
      'delegate',
      'comment',
    ],
  })
  @ApiQuery({
    name: 'resourceType',
    required: false,
    description: 'Filtrar por tipo de recurso',
    enum: [
      'document',
      'folder',
      'user',
      'member',
      'policy',
      'approval',
      'comment',
    ],
  })
  @ApiQuery({
    name: 'memberId',
    required: false,
    description: 'Filtrar por membro',
  })
  @ApiQuery({
    name: 'severity',
    required: false,
    description: 'Filtrar por severidade',
    enum: ['info', 'warning', 'critical'],
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Limite de resultados',
    type: Number,
  })
  @ApiQuery({
    name: 'offset',
    required: false,
    description: 'Offset para paginação',
    type: Number,
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('action') action?: AuditAction,
    @Query('resourceType') resourceType?: ResourceType,
    @Query('memberId') memberId?: string,
    @Query('severity') severity?: AuditSeverity,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('offset', new ParseIntPipe({ optional: true })) offset?: number,
  ) {
    return this.listAuditLogsUseCase.execute({
      organizationId,
      dateFrom: dateFrom ? new Date(dateFrom) : undefined,
      dateTo: dateTo ? new Date(dateTo) : undefined,
      action,
      resourceType,
      memberId,
      severity,
      limit,
      offset,
    });
  }
}
