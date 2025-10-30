import {
  Controller,
  Get,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { GetApprovalPolicyUseCase } from '../../useCases/policies/get-approval-policy.useCase';

@ApiTags('Organizations - Workflows - Approval Policies')
@ApiBearerAuth()
@Controller('organizations/:orgId/approval-policies')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class GetApprovalPolicyController {
  constructor(
    private readonly getApprovalPolicyUseCase: GetApprovalPolicyUseCase,
  ) {}

  @Get(':policyId')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('workflows.read')
  @ApiOperation({
    summary: 'Obter política de aprovação',
    description:
      'Obtém os detalhes completos de uma política de aprovação incluindo suas etapas.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('policyId') policyId: string,
  ) {
    return this.getApprovalPolicyUseCase.execute({
      organizationId,
      policyId,
    });
  }
}
