import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ApprovalWorkflow, {
  ApprovalWorkflowStatus,
} from '../../../../../../database/models/approval-workflow.model';
import ApprovalWorkflowStep, {
  ApprovalWorkflowStepStatus,
} from '../../../../../../database/models/approval-workflow-step.model';
import ApprovalAction, {
  ApprovalActionType,
} from '../../../../../../database/models/approval-action.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import Document from '../../../../../../database/models/document.model';
import { ApprovalStepCompletedPublisher } from '../../events/approvalStepCompleted.publisher';
import { ApprovalWorkflowCompletedPublisher } from '../../events/approvalWorkflowCompleted.publisher';

type Params = {
  workflowId: string;
  stepId: string;
  memberId: string;
  organizationId: string;
  comment: string;
};

type Response = {
  id: string;
  action: ApprovalActionType;
  step: {
    id: string;
    status: ApprovalWorkflowStepStatus;
  };
  workflow: {
    id: string;
    status: ApprovalWorkflowStatus;
    currentStepOrder: number;
  };
};

@Injectable()
export class RejectStepUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(ApprovalWorkflow)
    private readonly approvalWorkflowModel: typeof ApprovalWorkflow,
    @InjectModel(ApprovalWorkflowStep)
    private readonly approvalWorkflowStepModel: typeof ApprovalWorkflowStep,
    @InjectModel(ApprovalAction)
    private readonly approvalActionModel: typeof ApprovalAction,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    private readonly approvalStepCompletedPublisher: ApprovalStepCompletedPublisher,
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

    const { workflowId, stepId, memberId, organizationId, comment } = params;

    // Get workflow with steps
    const workflow = await this.approvalWorkflowModel.findOne({
      where: { id: workflowId },
      include: [
        {
          model: ApprovalWorkflowStep,
          as: 'steps',
        },
        // Scope to the organization through the workflow's document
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
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.workflows.notFound');
    }

    // Validate workflow is in progress
    if (workflow.status !== ApprovalWorkflowStatus.IN_PROGRESS) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.workflows.notInProgressToReject',
      );
    }

    // Get the specific step
    const step = workflow.steps.find((s) => s.id === stepId);
    if (!step) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.workflows.stepNotFound',
      );
    }

    // Validate step is pending
    if (step.status !== ApprovalWorkflowStepStatus.PENDING) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.workflows.stepAlreadyProcessed',
      );
    }

    // Get member with roles
    const member = await this.organizationMemberModel.findOne({
      where: { id: memberId, organizationId },
      include: [
        {
          association: 'roles',
          attributes: ['id'],
        },
      ],
      transaction,
    });

    if (!member) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.workflows.memberNotFound',
      );
    }

    // Check if member has any of the required roles for this step
    const memberRoleIds = member.roles?.map((role) => role.id) || [];
    const hasRequiredRole = step.approverRoleIds.some((roleId) =>
      memberRoleIds.includes(roleId),
    );

    if (!hasRequiredRole) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.workflows.cannotRejectStep',
      );
    }

    // Check if member already took action on this step
    const existingAction = await this.approvalActionModel.findOne({
      where: {
        approvalWorkflowStepId: step.id,
        approverMemberId: memberId,
      },
      transaction,
    });

    if (existingAction) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.workflows.alreadyActed',
      );
    }

    // Create rejection action
    const action = await this.approvalActionModel.create(
      {
        approvalWorkflowStepId: step.id,
        approverMemberId: memberId,
        action: ApprovalActionType.REJECTED,
        comment,
        actionAt: new Date(),
      },
      { transaction },
    );

    // Update step status
    step.status = ApprovalWorkflowStepStatus.REJECTED;
    step.completedAt = new Date();
    await step.save({ transaction });

    // Publish step completed event
    await this.approvalStepCompletedPublisher.execute(
      {
        workflowId: workflow.id,
        stepId: step.id,
        stepOrder: step.stepOrder,
        status: 'rejected',
        organizationId,
      },
      transaction,
    );

    // If step is required, reject entire workflow
    if (step.isRequired) {
      workflow.status = ApprovalWorkflowStatus.REJECTED;
      workflow.completedAt = new Date();
      await workflow.save({ transaction });

      // Publish workflow completed event
      await this.approvalWorkflowCompletedPublisher.execute(
        {
          workflowId: workflow.id,
          documentId: workflow.documentId,
          status: 'rejected',
          organizationId,
        },
        transaction,
      );
    } else {
      // Optional step rejection - skip and move to next step
      const nextStep = workflow.steps.find(
        (s) =>
          s.stepOrder > step.stepOrder &&
          s.status === ApprovalWorkflowStepStatus.PENDING,
      );

      if (nextStep) {
        workflow.currentStepOrder = nextStep.stepOrder;
        await workflow.save({ transaction });
      } else {
        // Check if all required steps are approved
        const allRequiredApproved = workflow.steps
          .filter((s) => s.isRequired)
          .every((s) => s.status === ApprovalWorkflowStepStatus.APPROVED);

        if (allRequiredApproved) {
          // Workflow is complete
          workflow.status = ApprovalWorkflowStatus.APPROVED;
          workflow.completedAt = new Date();
          await workflow.save({ transaction });

          // Publish workflow completed event
          await this.approvalWorkflowCompletedPublisher.execute(
            {
              workflowId: workflow.id,
              documentId: workflow.documentId,
              status: 'approved',
              organizationId,
            },
            transaction,
          );
        }
      }
    }

    return {
      id: action.id,
      action: action.action,
      step: {
        id: step.id,
        status: step.status,
      },
      workflow: {
        id: workflow.id,
        status: workflow.status,
        currentStepOrder: workflow.currentStepOrder,
      },
    };
  }
}
