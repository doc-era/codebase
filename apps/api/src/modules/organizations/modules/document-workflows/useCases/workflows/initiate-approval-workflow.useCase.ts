import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ApprovalPolicy from '../../../../../../database/models/approval-policy.model';
import ApprovalPolicyStep from '../../../../../../database/models/approval-policy-step.model';
import ApprovalWorkflow, {
  ApprovalWorkflowStatus,
} from '../../../../../../database/models/approval-workflow.model';
import ApprovalWorkflowStep, {
  ApprovalWorkflowStepStatus,
} from '../../../../../../database/models/approval-workflow-step.model';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import { ApprovalWorkflowCreatedPublisher } from '../../events/approvalWorkflowCreated.publisher';
import { Op } from 'sequelize';

type Params = {
  documentId: string;
  documentVersionId: string;
  policyId: string;
  organizationId: string;
  userId: string;
};

type Response = {
  id: string;
  documentId: string;
  documentVersionId: string;
  approvalPolicyId: string;
  status: ApprovalWorkflowStatus;
  currentStepOrder: number;
  steps: Array<{
    id: string;
    stepOrder: number;
    stepName: string;
    status: ApprovalWorkflowStepStatus;
    dueAt: Date | null;
  }>;
};

@Injectable()
export class InitiateApprovalWorkflowUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(ApprovalPolicy)
    private readonly approvalPolicyModel: typeof ApprovalPolicy,
    @InjectModel(ApprovalPolicyStep)
    private readonly approvalPolicyStepModel: typeof ApprovalPolicyStep,
    @InjectModel(ApprovalWorkflow)
    private readonly approvalWorkflowModel: typeof ApprovalWorkflow,
    @InjectModel(ApprovalWorkflowStep)
    private readonly approvalWorkflowStepModel: typeof ApprovalWorkflowStep,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentVersion)
    private readonly documentVersionModel: typeof DocumentVersion,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    private readonly approvalWorkflowCreatedPublisher: ApprovalWorkflowCreatedPublisher,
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

    const { documentId, documentVersionId, policyId, organizationId, userId } =
      params;

    // Get member from userId
    const member = await this.organizationMemberModel.findOne({
      where: { userId, organizationId },
      transaction,
    });

    if (!member) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.workflows.memberNotFound',
      );
    }

    // Validate document exists
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      transaction,
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    // Validate document version exists and belongs to the document
    const documentVersion = await this.documentVersionModel.findOne({
      where: { id: documentVersionId, documentId },
      transaction,
    });

    if (!documentVersion) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.workflows.versionNotFound',
      );
    }

    // Check if there's already an active workflow for this document version
    const existingWorkflow = await this.approvalWorkflowModel.findOne({
      where: {
        documentVersionId,
        status: {
          [Op.in]: [
            ApprovalWorkflowStatus.PENDING,
            ApprovalWorkflowStatus.IN_PROGRESS,
          ],
        },
      },
      transaction,
    });

    if (existingWorkflow) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.workflows.activeWorkflowExists',
      );
    }

    // Validate policy exists and is active
    const policy = await this.approvalPolicyModel.findOne({
      where: {
        id: policyId,
        organizationId,
        isActive: true,
      },
      include: [
        {
          model: ApprovalPolicyStep,
          as: 'steps',
          required: false,
        },
      ],
      transaction,
    });

    if (!policy) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.workflows.policyNotFoundOrInactive',
      );
    }

    if (!policy.steps || policy.steps.length === 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.workflows.policyHasNoSteps',
      );
    }

    // Sort steps by order
    const sortedSteps = [...policy.steps].sort(
      (a, b) => a.stepOrder - b.stepOrder,
    );

    // Create workflow
    const workflow = await this.approvalWorkflowModel.create(
      {
        documentId,
        documentVersionId,
        approvalPolicyId: policy.id,
        status: ApprovalWorkflowStatus.IN_PROGRESS,
        currentStepOrder: 1,
        initiatedByMemberId: member.id,
        completedAt: null,
      },
      { transaction },
    );

    // Create workflow steps
    const now = new Date();
    const workflowSteps = await Promise.all(
      sortedSteps.map(async (step) => {
        // Calculate due date based on SLA
        let dueAt: Date | null = null;
        if (step.slaHours) {
          dueAt = new Date(now);
          dueAt.setHours(dueAt.getHours() + step.slaHours);
        }

        return this.approvalWorkflowStepModel.create(
          {
            approvalWorkflowId: workflow.id,
            approvalPolicyStepId: step.id,
            stepOrder: step.stepOrder,
            stepName: step.stepName,
            approverRoleIds: step.approverRoleIds,
            status: ApprovalWorkflowStepStatus.PENDING,
            isRequired: step.isRequired,
            slaHours: step.slaHours,
            dueAt,
            completedAt: null,
          },
          { transaction },
        );
      }),
    );

    // Publish event
    await this.approvalWorkflowCreatedPublisher.execute(
      {
        workflowId: workflow.id,
        documentId: workflow.documentId,
        policyId: workflow.approvalPolicyId,
        organizationId,
      },
      transaction,
    );

    return {
      id: workflow.id,
      documentId: workflow.documentId,
      documentVersionId: workflow.documentVersionId,
      approvalPolicyId: workflow.approvalPolicyId,
      status: workflow.status,
      currentStepOrder: workflow.currentStepOrder,
      steps: workflowSteps.map((step) => ({
        id: step.id,
        stepOrder: step.stepOrder,
        stepName: step.stepName,
        status: step.status,
        dueAt: step.dueAt,
      })),
    };
  }
}
