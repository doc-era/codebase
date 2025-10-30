import {
  Body,
  Controller,
  Param,
  Put,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { UpdateApprovalPolicyStepsUseCase } from '../../useCases/policies/update-approval-policy-steps.useCase';
import { UpdateApprovalPolicyStepsDto } from '../../dto/policies/update-approval-policy-steps.dto';

@ApiTags('Organizations - Workflows - Approval Policies')
@ApiBearerAuth()
@Controller('organizations/:orgId/approval-policies')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class UpdateApprovalPolicyStepsController {
  constructor(
    private readonly updateApprovalPolicyStepsUseCase: UpdateApprovalPolicyStepsUseCase,
  ) {}

  @Put(':policyId/steps')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('workflows.update')
  @ApiOperation({
    summary: 'Atualizar etapas de uma política de aprovação',
    description:
      'Atualiza as etapas de uma política de aprovação. Todas as etapas existentes serão substituídas pelas novas.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('policyId') policyId: string,
    @Body() body: UpdateApprovalPolicyStepsDto,
  ) {
    return this.updateApprovalPolicyStepsUseCase.execute({
      organizationId,
      policyId,
      steps: body.steps,
    });
  }
}
