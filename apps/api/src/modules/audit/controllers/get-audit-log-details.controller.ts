import {
  Controller,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../organizations/guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../organizations/decorators/require-org-permission.decorator';
import { GetAuditLogDetailsUseCase } from '../useCases/get-audit-log-details.useCase';

@ApiTags('Organizations - Audit')
@ApiBearerAuth()
@Controller('organizations/:orgId/audit/logs')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetAuditLogDetailsController {
  constructor(
    private readonly getAuditLogDetailsUseCase: GetAuditLogDetailsUseCase,
  ) {}

  @Get(':logId')
  @RequireOrgPermission('audit.view')
  @ApiOperation({ summary: 'Obter detalhes de um log de auditoria' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('logId') logId: string,
  ) {
    return this.getAuditLogDetailsUseCase.execute({
      organizationId,
      logId,
    });
  }
}

