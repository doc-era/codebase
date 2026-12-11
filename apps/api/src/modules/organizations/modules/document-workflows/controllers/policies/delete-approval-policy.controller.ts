import {
  Controller,
  Delete,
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
import { DeleteApprovalPolicyUseCase } from '../../useCases/policies/delete-approval-policy.useCase';
import { requestLocale } from '../../../../../../shared/i18n/request-locale';

@ApiTags('Organizations - Workflows - Approval Policies')
@ApiBearerAuth()
@Controller('organizations/:orgId/approval-policies')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class DeleteApprovalPolicyController {
  constructor(
    private readonly deleteApprovalPolicyUseCase: DeleteApprovalPolicyUseCase,
  ) {}

  @Delete(':policyId')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('workflows.delete')
  @ApiOperation({
    summary: 'Excluir política de aprovação',
    description:
      'Exclui (desativa) uma política de aprovação. Políticas em uso não podem ser removidas permanentemente.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('policyId') policyId: string,
    @Req() req: Request,
  ) {
    return this.deleteApprovalPolicyUseCase.execute({
      organizationId,
      policyId,
      locale: requestLocale(req),
    });
  }
}
