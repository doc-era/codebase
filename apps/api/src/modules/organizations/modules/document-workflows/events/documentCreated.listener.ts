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
import { InitiateApprovalWorkflowUseCase } from '../useCases/workflows/initiate-approval-workflow.useCase';
import { ApprovalPolicyTriggerType } from '../../../../../database/models/approval-policy.model';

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

    // Get document with type
    const document = await this.documentModel.findOne({
      where: { id: documentId },
      transaction,
    });

    if (!document) {
      return;
    }

    // Find active policies with AUTO_ON_UPLOAD trigger
    const policies = await this.approvalPolicyModel.findAll({
      where: {
        organizationId,
        isActive: true,
        triggerType: ApprovalPolicyTriggerType.AUTO_ON_UPLOAD,
      },
      transaction,
    });

    // For now, use first policy without filtering by document type
    // Document type filtering can be added later when needed
    // In the future, we could add logic to select the most appropriate policy
    if (policies.length > 0) {
      const policy = policies[0];

      await this.initiateApprovalWorkflowUseCase.execute(
        {
          documentId: document.id,
          policyId: policy.id,
          organizationId,
          userId: createdByUserId,
        },
        transaction,
      );
    }
  }
}
