import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { APPROVAL_EXCHANGE } from '../../../../events/exchanges';

export type ApprovalStepCompletedPublisherParams = {
  workflowId: string;
  stepId: string;
  stepOrder: number;
  status: 'approved' | 'rejected' | 'skipped';
  organizationId: string;
};

type Response = void;

@Injectable()
export class ApprovalStepCompletedPublisher
  implements IUseCase<ApprovalStepCompletedPublisherParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<ApprovalStepCompletedPublisherParams>,
  ) {}

  public async execute(
    params: ApprovalStepCompletedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: APPROVAL_EXCHANGE,
        routingKey: 'approval.step.completed',
        message: params,
      },
      transaction,
    );
  }
}
