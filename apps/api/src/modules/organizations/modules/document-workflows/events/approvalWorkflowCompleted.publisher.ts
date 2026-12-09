import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { APPROVAL_EXCHANGE } from '../../../../events/exchanges';

export type ApprovalWorkflowCompletedPublisherParams = {
  workflowId: string;
  documentId: string;
  status: 'approved' | 'rejected' | 'cancelled';
  organizationId: string;
};

type Response = void;

@Injectable()
export class ApprovalWorkflowCompletedPublisher
  implements IUseCase<ApprovalWorkflowCompletedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<ApprovalWorkflowCompletedPublisherParams>,
  ) {}

  public async execute(
    params: ApprovalWorkflowCompletedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: APPROVAL_EXCHANGE,
        routingKey: 'approval.workflow.completed',
        message: params,
      },
      transaction,
    );
  }
}
