import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
  ParseBoolPipe,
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
import { ListSecurityAlertsUseCase } from '../useCases/list-security-alerts.useCase';
import {
  SecurityAlertType,
  SecurityAlertSeverity,
} from '../../../database/models/security-alert.model';

@ApiTags('Organizations - Audit')
@ApiBearerAuth()
@Controller('organizations/:orgId/audit/security-alerts')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListSecurityAlertsController {
  constructor(
    private readonly listSecurityAlertsUseCase: ListSecurityAlertsUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('audit.security_alerts.view')
  @ApiOperation({ summary: 'Listar alertas de segurança' })
  @ApiQuery({
    name: 'alertType',
    required: false,
    description: 'Filtrar por tipo de alerta',
    enum: [
      'mass_download',
      'unusual_access',
      'failed_attempts',
      'suspicious_location',
      'privilege_escalation',
    ],
  })
  @ApiQuery({
    name: 'severity',
    required: false,
    description: 'Filtrar por severidade',
    enum: ['low', 'medium', 'high'],
  })
  @ApiQuery({
    name: 'resolved',
    required: false,
    description: 'Filtrar por status de resolução',
    type: Boolean,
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
    @Query('alertType') alertType?: SecurityAlertType,
    @Query('severity') severity?: SecurityAlertSeverity,
    @Query('resolved', new ParseBoolPipe({ optional: true }))
    resolved?: boolean,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('offset', new ParseIntPipe({ optional: true })) offset?: number,
  ) {
    return this.listSecurityAlertsUseCase.execute({
      organizationId,
      alertType,
      severity,
      resolved,
      limit,
      offset,
    });
  }
}
