import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ApprovalWorkflow, {
  ApprovalWorkflowStatus,
} from '../../../../../../database/models/approval-workflow.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import Document from '../../../../../../database/models/document.model';
import { ApprovalWorkflowCompletedPublisher } from '../../events/approvalWorkflowCompleted.publisher';

type Params = {
  workflowId: string;
  organizationId: string;
  memberId: string;
  hasWorkflowsManagePermission?: boolean;
};

type Response = {
  id: string;
  status: ApprovalWorkflowStatus;
};

@Injectable()
export class CancelApprovalWorkflowUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(ApprovalWorkflow)
    private readonly approvalWorkflowModel: typeof ApprovalWorkflow,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    private readonly approvalWorkflowCompletedPublisher: ApprovalWorkflowCompletedPublisher,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const {
      workflowId,
      organizationId,
      memberId,
      hasWorkflowsManagePermission = false,
    } = params;

    // Get workflow scoped to the organization through its document
    const workflow = await this.approvalWorkflowModel.findOne({
      where: { id: workflowId },
      include: [
        {
          model: Document,
          as: 'document',
          where: { organizationId },
          required: true,
          attributes: ['id', 'organizationId'],
        },
      ],
      transaction,
    });

    if (!workflow) {
      throw new NotFoundException('Workflow de aprovação não encontrado');
    }

    // Validate workflow is in a cancellable state
    if (
      ![
        ApprovalWorkflowStatus.PENDING,
        ApprovalWorkflowStatus.IN_PROGRESS,
      ].includes(workflow.status)
    ) {
      throw new BadRequestException(
        'Apenas workflows pendentes ou em andamento podem ser cancelados',
      );
    }

    // Check permission - only who initiated or has manage permission can cancel
    if (
      workflow.initiatedByMemberId !== memberId &&
      !hasWorkflowsManagePermission
    ) {
      throw new ForbiddenException(
        'Você não tem permissão para cancelar este workflow',
      );
    }

    // Update workflow status
    workflow.status = ApprovalWorkflowStatus.CANCELLED;
    workflow.completedAt = new Date();
    await workflow.save({ transaction });

    // Written to the outbox in this transaction: published only once the
    // cancellation is committed, so consumers never observe a cancellation
    // that was rolled back
    await this.approvalWorkflowCompletedPublisher.execute(
      {
        workflowId: workflow.id,
        documentId: workflow.documentId,
        status: 'cancelled',
        organizationId,
      },
      transaction,
    );

    return {
      id: workflow.id,
      status: workflow.status,
    };
  }
}
