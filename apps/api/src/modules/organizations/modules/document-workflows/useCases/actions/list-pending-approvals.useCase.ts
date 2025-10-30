import { Injectable } from '@nestjs/common';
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
import ApprovalAction from '../../../../../../database/models/approval-action.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import Document from '../../../../../../database/models/document.model';
import ApprovalPolicy from '../../../../../../database/models/approval-policy.model';
import User from '../../../../../../database/models/user.model';
import { Op } from 'sequelize';

type Params = {
  organizationId: string;
  memberId: string;
  page?: number;
  limit?: number;
};

type Response = {
  workflows: Array<{
    id: string;
    status: string;
    currentStepOrder: number;
    document: {
      id: string;
      name: string;
      type: string;
    };
    policy: {
      id: string;
      name: string;
    };
    currentStep: {
      id: string;
      stepOrder: number;
      stepName: string;
      dueAt: Date | null;
    };
    initiatedBy: {
      id: string;
      name: string;
    };
    createdAt: Date;
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class ListPendingApprovalsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    @InjectModel(ApprovalWorkflow)
    private readonly approvalWorkflowModel: typeof ApprovalWorkflow,
    @InjectModel(ApprovalWorkflowStep)
    private readonly approvalWorkflowStepModel: typeof ApprovalWorkflowStep,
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

    const { organizationId, memberId, page = 1, limit = 10 } = params;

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
      return {
        workflows: [],
        pagination: { page, limit, total: 0, totalPages: 0 },
      };
    }

    const memberRoleIds = member.roles?.map((role) => role.id) || [];

    console.log('[ListPendingApprovals] Member:', {
      memberId: member.id,
      roleIds: memberRoleIds,
      rolesCount: memberRoleIds.length,
    });

    if (memberRoleIds.length === 0) {
      console.log('[ListPendingApprovals] Member has no roles');
      return {
        workflows: [],
        pagination: { page, limit, total: 0, totalPages: 0 },
      };
    }

    // Find pending workflow steps where member has required role
    // and hasn't already taken action
    console.log(
      '[ListPendingApprovals] Searching for pending steps with query:',
      {
        roleIds: memberRoleIds,
        sqlFragment: `approver_role_ids ?| ARRAY[${memberRoleIds.map((id) => `'${id}'`).join(', ')}]`,
      },
    );

    const pendingSteps = await this.approvalWorkflowStepModel.findAll({
      where: {
        status: ApprovalWorkflowStepStatus.PENDING,
        [Op.and]: [
          this.sequelize.literal(
            `approver_role_ids ?| ARRAY[${memberRoleIds.map((id) => `'${id}'`).join(', ')}]`,
          ),
        ],
      },
      include: [
        {
          model: ApprovalWorkflow,
          as: 'workflow',
          where: {
            status: ApprovalWorkflowStatus.IN_PROGRESS,
          },
          include: [
            {
              model: Document,
              as: 'document',
              where: { organizationId },
              attributes: ['id', 'name'],
            },
            {
              model: ApprovalPolicy,
              as: 'approvalPolicy',
              attributes: ['id', 'name'],
            },
            {
              model: OrganizationMember,
              as: 'initiatedBy',
              attributes: ['id'],
              include: [
                {
                  model: User,
                  as: 'user',
                  attributes: ['firstName', 'lastName'],
                },
              ],
            },
          ],
        },
        {
          model: ApprovalAction,
          as: 'actions',
          where: {
            approverMemberId: memberId,
          },
          required: false,
        },
      ],
      transaction,
    });

    console.log('[ListPendingApprovals] Found pending steps:', {
      count: pendingSteps.length,
      steps: pendingSteps.map((s) => ({
        id: s.id,
        stepName: s.stepName,
        approverRoleIds: s.approverRoleIds,
        workflowId: s.workflow?.id,
        actionsCount: s.actions?.length || 0,
      })),
    });

    // Filter out steps where member already took action
    const stepsWithoutAction = pendingSteps.filter(
      (step) => step.actions.length === 0,
    );

    console.log('[ListPendingApprovals] Steps without member action:', {
      count: stepsWithoutAction.length,
    });

    // Get unique workflows
    const uniqueWorkflows = Array.from(
      new Set(stepsWithoutAction.map((step) => step.workflow.id)),
    ).map((workflowId) => {
      const step = stepsWithoutAction.find(
        (s) => s.workflow.id === workflowId,
      )!;
      return step.workflow;
    });

    console.log('[ListPendingApprovals] Unique workflows found:', {
      count: uniqueWorkflows.length,
      workflows: uniqueWorkflows.map((w) => ({
        id: w.id,
        status: w.status,
        documentName: w.document?.name,
      })),
    });

    // Apply pagination
    const total = uniqueWorkflows.length;
    const totalPages = Math.ceil(total / limit);
    const offset = (page - 1) * limit;
    const paginatedWorkflows = uniqueWorkflows.slice(offset, offset + limit);

    return {
      workflows: paginatedWorkflows.map((workflow) => {
        const currentStep = stepsWithoutAction.find(
          (step) =>
            step.workflow.id === workflow.id &&
            step.stepOrder === workflow.currentStepOrder,
        )!;

        return {
          id: workflow.id,
          status: workflow.status,
          currentStepOrder: workflow.currentStepOrder,
          document: {
            id: workflow.document.id,
            name: workflow.document.name,
            type: 'document', // Document type to be added to model in the future
          },
          policy: {
            id: workflow.approvalPolicy.id,
            name: workflow.approvalPolicy.name,
          },
          currentStep: {
            id: currentStep.id,
            stepOrder: currentStep.stepOrder,
            stepName: currentStep.stepName,
            dueAt: currentStep.dueAt,
          },
          initiatedBy: {
            id: workflow.initiatedBy.id,
            name: workflow.initiatedBy.user
              ? `${workflow.initiatedBy.user.firstName} ${workflow.initiatedBy.user.lastName}`
              : 'Usuário',
          },
          createdAt: workflow.createdAt,
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }
}
