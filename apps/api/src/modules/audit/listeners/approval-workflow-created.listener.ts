import { Injectable } from '@nestjs/common';
import { RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';
import { APPROVAL_EXCHANGE } from '../../events/exchanges';
import { AuditService } from '../audit.service';

export type ApprovalWorkflowCreatedEvent = {
  workflowId: string;
  documentId: string;
  policyId: string;
  organizationId: string;
};

/**
 * Audit listener for approval.workflow.created events
 * Creates audit log entries when approval workflows are initiated
 */
@Injectable()
export class ApprovalWorkflowCreatedAuditListener {
  constructor(private readonly auditService: AuditService) {}

  @RabbitSubscribe({
    exchange: APPROVAL_EXCHANGE,
    routingKey: 'approval.workflow.created',
    queue: 'approval.workflow.created.audit',
  })
  public async handle(event: ApprovalWorkflowCreatedEvent): Promise<void> {
    await this.auditService.log({
      organizationId: event.organizationId,
      action: 'create',
      resourceType: 'approval',
      resourceId: event.workflowId,
      metadata: {
        details: {
          documentId: event.documentId,
          policyId: event.policyId,
        },
      },
      isSystemAction: true, // Workflow creation is typically system-initiated
    });
  }
}
