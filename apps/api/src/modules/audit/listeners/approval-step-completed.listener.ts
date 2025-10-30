import { Injectable } from '@nestjs/common';
import { RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';
import { APPROVAL_EXCHANGE } from '../../events/exchanges';
import { AuditService } from '../audit.service';

export type ApprovalStepCompletedEvent = {
  workflowId: string;
  stepId: string;
  stepOrder: number;
  status: 'approved' | 'rejected' | 'skipped';
  organizationId: string;
};

/**
 * Audit listener for approval.step.completed events
 * Creates audit log entries when approval steps are completed (approved/rejected)
 */
@Injectable()
export class ApprovalStepCompletedAuditListener {
  constructor(private readonly auditService: AuditService) {}

  @RabbitSubscribe({
    exchange: APPROVAL_EXCHANGE,
    routingKey: 'approval.step.completed',
    queue: 'approval.step.completed.audit',
  })
  public async handle(event: ApprovalStepCompletedEvent): Promise<void> {
    const action = event.status === 'approved' ? 'approve' : 'reject';

    await this.auditService.log({
      organizationId: event.organizationId,
      action,
      resourceType: 'approval',
      resourceId: event.workflowId,
      metadata: {
        details: {
          stepId: event.stepId,
          stepOrder: event.stepOrder,
          status: event.status,
        },
      },
      isSystemAction: false,
    });
  }
}
