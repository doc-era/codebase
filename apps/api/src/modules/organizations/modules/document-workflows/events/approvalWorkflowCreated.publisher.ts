import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { APPROVAL_EXCHANGE } from '../../../../events/exchanges';

export type ApprovalWorkflowCreatedPublisherParams = {
  workflowId: string;
  documentId: string;
  policyId: string;
  organizationId: string;
};

type Response = void;

@Injectable()
export class ApprovalWorkflowCreatedPublisher
  implements IUseCase<ApprovalWorkflowCreatedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<ApprovalWorkflowCreatedPublisherParams>,
  ) {}

  public async execute(
    params: ApprovalWorkflowCreatedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: APPROVAL_EXCHANGE,
        routingKey: 'approval.workflow.created',
        message: params,
      },
      transaction,
    );
  }
}
