import {
  Controller,
  Patch,
  Param,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiProperty,
} from '@nestjs/swagger';
import { IsString } from 'class-validator';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../organizations/guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../organizations/decorators/require-org-permission.decorator';
import { ResolveSecurityAlertUseCase } from '../useCases/resolve-security-alert.useCase';

class ResolveSecurityAlertDto {
  @ApiProperty()
  @IsString()
  resolutionNotes: string;
}

@ApiTags('Organizations - Audit')
@ApiBearerAuth()
@Controller('organizations/:orgId/audit/security-alerts')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ResolveSecurityAlertController {
  constructor(
    private readonly resolveSecurityAlertUseCase: ResolveSecurityAlertUseCase,
  ) {}

  @Patch(':alertId/resolve')
  @RequireOrgPermission('audit.security_alerts.resolve')
  @ApiOperation({ summary: 'Resolver um alerta de segurança' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('alertId') alertId: string,
    @Body() body: ResolveSecurityAlertDto,
    @Request() req: any,
  ) {
    // Get member ID from the organization
    const member = req.organizationMember;

    return this.resolveSecurityAlertUseCase.execute({
      organizationId,
      alertId,
      resolvedByMemberId: member.id,
      resolutionNotes: body.resolutionNotes,
    });
  }
}
