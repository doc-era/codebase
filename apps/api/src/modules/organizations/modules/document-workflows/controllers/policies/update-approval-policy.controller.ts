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
import { UpdateApprovalPolicyUseCase } from '../../useCases/policies/update-approval-policy.useCase';
import { UpdateApprovalPolicyDto } from '../../dto/policies/update-approval-policy.dto';

@ApiTags('Organizations - Workflows - Approval Policies')
@ApiBearerAuth()
@Controller('organizations/:orgId/approval-policies')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class UpdateApprovalPolicyController {
  constructor(
    private readonly updateApprovalPolicyUseCase: UpdateApprovalPolicyUseCase,
  ) {}

  @Put(':policyId')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('workflows.update')
  @ApiOperation({
    summary: 'Atualizar política de aprovação',
    description:
      'Atualiza os metadados de uma política de aprovação. Para alterar etapas, use PUT /organizations/:orgId/approval-policies/:policyId/steps.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('policyId') policyId: string,
    @Body() body: UpdateApprovalPolicyDto,
  ) {
    return this.updateApprovalPolicyUseCase.execute({
      organizationId,
      policyId,
      ...body,
    });
  }
}
