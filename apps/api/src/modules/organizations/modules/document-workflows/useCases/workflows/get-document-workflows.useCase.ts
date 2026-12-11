import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ApprovalWorkflow from '../../../../../../database/models/approval-workflow.model';
import ApprovalWorkflowStep from '../../../../../../database/models/approval-workflow-step.model';
import ApprovalAction from '../../../../../../database/models/approval-action.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import User from '../../../../../../database/models/user.model';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import ApprovalPolicy from '../../../../../../database/models/approval-policy.model';
import {
  contentCreatorName,
  customerAccountCreatorInclude,
  toContentCreator,
} from '../../../../../../shared/utils/content-creator';

type Params = {
  documentId: string;
  organizationId: string;
};

type Response = Array<{
  id: string;
  documentId: string;
  documentVersionId: string;
  approvalPolicyId: string;
  status: string;
  currentStepOrder: number;
  policy: {
    id: string;
    name: string;
  };
  version: {
    id: string;
    versionNumber: number;
    uploadedBy: {
      name: string;
    };
    createdAt: Date;
  };
  initiatedBy: {
    id: string;
    name: string;
  };
  steps: Array<{
    id: string;
    stepOrder: number;
    stepName: string;
    status: string;
    isRequired: boolean;
    dueAt: Date | null;
    completedAt: Date | null;
    actions: Array<{
      id: string;
      action: string;
      comment: string | null;
      actionAt: Date;
      approver: {
        id: string;
        name: string;
      };
    }>;
  }>;
  createdAt: Date;
  completedAt: Date | null;
}>;

@Injectable()
export class GetDocumentWorkflowsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(ApprovalWorkflow)
    private readonly approvalWorkflowModel: typeof ApprovalWorkflow,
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

    const { documentId, organizationId } = params;

    // Validate document exists
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      transaction,
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    // Get all workflows for this document
    const workflows = await this.approvalWorkflowModel.findAll({
      where: { documentId },
      include: [
        {
          model: ApprovalPolicy,
          as: 'approvalPolicy',
          attributes: ['id', 'name'],
        },
        {
          model: DocumentVersion,
          as: 'documentVersion',
          attributes: ['id', 'versionNumber', 'createdAt'],
          include: [
            {
              model: User,
              as: 'uploadedBy',
              attributes: ['id', 'firstName', 'lastName'],
            },
            customerAccountCreatorInclude('uploadedByCustomerAccount'),
          ],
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
        {
          model: ApprovalWorkflowStep,
          as: 'steps',
          include: [
            {
              model: ApprovalAction,
              as: 'actions',
              include: [
                {
                  model: OrganizationMember,
                  as: 'approver',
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
          ],
        },
      ],
      order: [
        ['createdAt', 'DESC'],
        [{ model: ApprovalWorkflowStep, as: 'steps' }, 'stepOrder', 'ASC'],
        [
          { model: ApprovalWorkflowStep, as: 'steps' },
          { model: ApprovalAction, as: 'actions' },
          'actionAt',
          'ASC',
        ],
      ],
      transaction,
    });

    return workflows.map((workflow) => ({
      id: workflow.id,
      documentId: workflow.documentId,
      documentVersionId: workflow.documentVersionId,
      approvalPolicyId: workflow.approvalPolicyId,
      status: workflow.status,
      currentStepOrder: workflow.currentStepOrder,
      policy: {
        id: workflow.approvalPolicy.id,
        name: workflow.approvalPolicy.name,
      },
      version: {
        id: workflow.documentVersion.id,
        versionNumber: workflow.documentVersion.versionNumber,
        uploadedBy: {
          name: contentCreatorName(
            toContentCreator(
              workflow.documentVersion.uploadedBy,
              workflow.documentVersion.uploadedByCustomerAccount,
            ),
          ),
        },
        createdAt: workflow.documentVersion.createdAt,
      },
      initiatedBy: {
        id: workflow.initiatedBy.id,
        name: [
          workflow.initiatedBy.user.firstName,
          workflow.initiatedBy.user.lastName,
        ]
          .filter(Boolean)
          .join(' '),
      },
      steps: workflow.steps.map((step) => ({
        id: step.id,
        stepOrder: step.stepOrder,
        stepName: step.stepName,
        status: step.status,
        isRequired: step.isRequired,
        dueAt: step.dueAt,
        completedAt: step.completedAt,
        actions: step.actions.map((action) => ({
          id: action.id,
          action: action.action,
          comment: action.comment,
          actionAt: action.actionAt,
          approver: {
            id: action.approver.id,
            name: [
              action.approver.user.firstName,
              action.approver.user.lastName,
            ]
              .filter(Boolean)
              .join(' '),
          },
        })),
      })),
      createdAt: workflow.createdAt,
      completedAt: workflow.completedAt,
    }));
  }
}
