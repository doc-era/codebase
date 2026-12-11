import {
  Controller,
  Post,
  Param,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { ValidatePolicyUseCase } from '../../useCases/policies/validate-policy.useCase';
import { AllowWhenReadOnly } from '../../../../decorators/allow-when-read-only.decorator';
import { requestLocale } from '../../../../../../shared/i18n/request-locale';

@ApiTags('Organizations - Workflows - Approval Policies')
@ApiBearerAuth()
@Controller('organizations/:orgId/approval-policies')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class ValidatePolicyController {
  constructor(private readonly validatePolicyUseCase: ValidatePolicyUseCase) {}

  @AllowWhenReadOnly('read: checks a policy, changes nothing')
  @Post(':policyId/validate')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('workflows.read')
  @ApiOperation({
    summary: 'Validar política de aprovação',
    description:
      'Valida se todos os cargos nas etapas da política possuem membros atribuídos. Retorna avisos se houver problemas.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('policyId') policyId: string,
    @Req() req: Request,
  ) {
    return this.validatePolicyUseCase.execute({
      organizationId,
      policyId,
      locale: requestLocale(req),
    });
  }
}
