import { Nack, RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { DocumentCreatedPublisherParams } from '../../documents/events/documentCreated.publisher';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import ApprovalPolicy from '../../../../../database/models/approval-policy.model';
import Document from '../../../../../database/models/document.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import { InitiateApprovalWorkflowUseCase } from '../useCases/workflows/initiate-approval-workflow.useCase';
import { ApprovalPolicyTriggerType } from '../../../../../database/models/approval-policy.model';
import { DocumentType } from '../../../../../database/models/document-type.model';
import { DocumentDocumentType } from '../../../../../database/models/document-document-type.model';

type Response = Nack | undefined | void;

@Injectable()
export class DocumentCreatedListener
  implements IUseCase<DocumentCreatedPublisherParams, Response>
{
  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(ApprovalPolicy)
    private readonly approvalPolicyModel: typeof ApprovalPolicy,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentVersion)
    private readonly documentVersionModel: typeof DocumentVersion,
    @InjectModel(DocumentDocumentType)
    private readonly documentDocumentTypeModel: typeof DocumentDocumentType,
    private readonly initiateApprovalWorkflowUseCase: InitiateApprovalWorkflowUseCase,
  ) {}

  @RabbitSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'document.created',
    queue: 'document.created.approval_workflows',
  })
  public async execute(
    params: DocumentCreatedPublisherParams,
  ): Promise<Response> {
    return this.sequelize.transaction(async (transaction) => {
      return this.checkAndInitiateApproval(params, transaction);
    });
  }

  private async checkAndInitiateApproval(
    params: DocumentCreatedPublisherParams,
    transaction: Transaction,
  ): Promise<Response> {
    const { documentId, organizationId, createdByUserId } = params;

    // Get document
    const document = await this.documentModel.findOne({
      where: { id: documentId },
      transaction,
    });

    if (!document) {
      return;
    }

    // Get the first version of the document (version_number = 1)
    const firstVersion = await this.documentVersionModel.findOne({
      where: { documentId, versionNumber: 1 },
      transaction,
    });

    if (!firstVersion) {
      // Document created without a version, skip approval workflow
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
      ],
      transaction,
    });

    // Find first matching policy
    for (const policy of policies) {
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
            documentId: document.id,
            documentVersionId: firstVersion.id,
            policyId: policy.id,
            organizationId,
            userId: createdByUserId,
          },
          transaction,
        );
        // Only initiate one workflow per document version
        break;
      }
    }
  }
}
