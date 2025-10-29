import {
  Controller,
  Param,
  Post,
  UseGuards,
  HttpCode,
  HttpStatus,
  Request,
  NotFoundException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectModel } from '@nestjs/sequelize';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { CancelApprovalWorkflowUseCase } from '../../useCases/workflows/cancel-approval-workflow.useCase';
import OrganizationMember from '../../../../../../database/models/organization-member.model';

@ApiTags('Organizations - Workflows - Approvals')
@ApiBearerAuth()
@Controller('organizations/:orgId/approval-workflows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class CancelWorkflowController {
  constructor(
    private readonly cancelApprovalWorkflowUseCase: CancelApprovalWorkflowUseCase,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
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
    @Request() req: any,
  ) {
    const member = await this.organizationMemberModel.findOne({
      where: {
        userId: req.user.id,
        organizationId,
      },
    });

    if (!member) {
      throw new NotFoundException('Membro da organização não encontrado');
    }

    // Check if user has workflows.delete permission
    // This will be handled by the use case logic
    return this.cancelApprovalWorkflowUseCase.execute({
      workflowId,
      organizationId,
      memberId: member.id,
      hasWorkflowsManagePermission: false, // Will be validated in use case based on who initiated
    });
  }
}
