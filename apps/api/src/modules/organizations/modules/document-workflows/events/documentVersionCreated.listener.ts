import { Nack } from '@golevelup/nestjs-rabbitmq';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { DocumentVersionCreatedPublisherParams } from '../../documents/events/documentVersionCreated.publisher';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import ApprovalPolicy from '../../../../../database/models/approval-policy.model';
import Document from '../../../../../database/models/document.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import { InitiateApprovalWorkflowUseCase } from '../useCases/workflows/initiate-approval-workflow.useCase';
import { ApprovalPolicyTriggerType } from '../../../../../database/models/approval-policy.model';
import { DocumentType } from '../../../../../database/models/document-type.model';
import { DocumentDocumentType } from '../../../../../database/models/document-document-type.model';
import ApprovalPolicyStep from '../../../../../database/models/approval-policy-step.model';
import ApprovalWorkflow, {
  ApprovalWorkflowStatus,
} from '../../../../../database/models/approval-workflow.model';
import { Op } from 'sequelize';

type Response = Nack | undefined | void;

@Injectable()
export class DocumentVersionCreatedListener
  implements IUseCase<DocumentVersionCreatedPublisherParams, Response>
{
  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(ApprovalPolicy)
    private readonly approvalPolicyModel: typeof ApprovalPolicy,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentVersion)
    private readonly documentVersionModel: typeof DocumentVersion,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    @InjectModel(DocumentDocumentType)
    private readonly documentDocumentTypeModel: typeof DocumentDocumentType,
    @InjectModel(ApprovalWorkflow)
    private readonly approvalWorkflowModel: typeof ApprovalWorkflow,
    private readonly initiateApprovalWorkflowUseCase: InitiateApprovalWorkflowUseCase,
  ) {}

  @DoceraSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'document.version.created',
    queue: 'document.version.created.approval_workflows',
  })
  public async execute(
    params: DocumentVersionCreatedPublisherParams,
  ): Promise<Response> {
    return this.sequelize.transaction(async (transaction) => {
      return this.checkAndInitiateApproval(params, transaction);
    });
  }

  private async checkAndInitiateApproval(
    params: DocumentVersionCreatedPublisherParams,
    transaction: Transaction,
  ): Promise<Response> {
    const { documentVersionId, organizationId } = params;

    // Get document version to obtain documentId and uploadedByUserId
    const documentVersion = await this.documentVersionModel.findOne({
      where: { id: documentVersionId },
      transaction,
    });

    if (!documentVersion) {
      return;
    }

    const { documentId, uploadedByUserId } = documentVersion;

    // Uploaded by a client through the portal: auto approval starts only on
    // member uploads (a workflow needs a member as initiator).
    if (!uploadedByUserId) {
      return;
    }

    // At-least-once delivery: a redelivered event finds the workflow it
    // already started. Initiating again would throw and dead-letter it.
    const activeWorkflow = await this.approvalWorkflowModel.findOne({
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

    if (activeWorkflow) {
      return;
    }

    // Get document to check its types
    const document = await this.documentModel.findOne({
      where: { id: documentId },
      transaction,
    });

    if (!document) {
      return;
    }

    // Get organization member from uploadedByUserId
    const member = await this.organizationMemberModel.findOne({
      where: { userId: uploadedByUserId, organizationId },
      transaction,
    });

    if (!member) {
      // User might not be a member of the organization (shouldn't happen, but handle gracefully)
      return;
    }

    // Get document's assigned types
    const documentTypeAssignments =
      await this.documentDocumentTypeModel.findAll({
        where: { documentId },
        attributes: ['documentTypeId'],
        transaction,
      });

    const documentTypeIds = documentTypeAssignments.map(
      (assignment) => assignment.documentTypeId,
    );

    // Find active policies with AUTO_ON_UPLOAD trigger, including their document types
    const policies = await this.approvalPolicyModel.findAll({
      where: {
        organizationId,
        isActive: true,
        triggerType: ApprovalPolicyTriggerType.AUTO_ON_UPLOAD,
      },
      include: [
        {
          model: DocumentType,
          as: 'documentTypesRelation',
          attributes: ['id'],
          through: { attributes: [] },
          required: false,
        },
        {
          model: ApprovalPolicyStep,
          as: 'steps',
          attributes: ['id'],
          required: false,
        },
      ],
      // Deterministic choice when several policies match (see below)
      order: [
        ['createdAt', 'ASC'],
        ['id', 'ASC'],
      ],
      transaction,
    });

    // Policies scoped to one of the document's types win over catch-all
    // policies (no types); within each group the oldest policy wins.
    const isTyped = (policy: ApprovalPolicy) =>
      (policy.documentTypesRelation || []).length > 0;
    policies.sort((a, b) => Number(isTyped(b)) - Number(isTyped(a)));

    // Find first matching policy
    for (const policy of policies) {
      // A policy without steps cannot start a workflow (the use case rejects
      // it); skip it rather than failing every upload's message.
      if (!policy.steps?.length) {
        continue;
      }

      const policyTypeIds = (policy.documentTypesRelation || []).map(
        (dt) => dt.id,
      );

      // Policy matches if:
      // 1. Policy has NO document types (applies to all documents)
      // 2. Document has at least one type that matches the policy's types
      const policyMatches =
        policyTypeIds.length === 0 ||
        (documentTypeIds.length > 0 &&
          documentTypeIds.some((id) => policyTypeIds.includes(id)));

      if (policyMatches) {
        await this.initiateApprovalWorkflowUseCase.execute(
          {
            documentId,
            documentVersionId: documentVersion.id,
            policyId: policy.id,
            organizationId,
            userId: uploadedByUserId,
          },
          transaction,
        );
        // Only initiate one workflow per document version
        break;
      }
    }
  }
}
