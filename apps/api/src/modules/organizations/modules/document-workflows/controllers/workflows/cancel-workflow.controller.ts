import {
  Controller,
  Param,
  Post,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { CurrentMember } from '../../../../decorators/current-member.decorator';
import { CancelApprovalWorkflowUseCase } from '../../useCases/workflows/cancel-approval-workflow.useCase';
import OrganizationMember from '../../../../../../database/models/organization-member.model';

@ApiTags('Organizations - Workflows - Approvals')
@ApiBearerAuth()
@Controller('organizations/:orgId/approval-workflows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class CancelWorkflowController {
  constructor(
    private readonly cancelApprovalWorkflowUseCase: CancelApprovalWorkflowUseCase,
  ) {}

  @Post(':workflowId/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cancelar workflow de aprovação',
    description:
      'Cancela um workflow de aprovação em andamento. Apenas quem iniciou ou tem permissão de gerenciar workflows pode cancelar.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('workflowId') workflowId: string,
    @CurrentMember() member: OrganizationMember,
  ) {
    // Only the member who initiated the workflow may cancel it; the use case
    // enforces this (hasWorkflowsManagePermission is not granted here).
    return this.cancelApprovalWorkflowUseCase.execute({
      workflowId,
      organizationId,
      memberId: member.id,
      hasWorkflowsManagePermission: false,
    });
  }
}
