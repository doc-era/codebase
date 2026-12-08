import { Injectable } from '@nestjs/common';
import { DoceraSubscribe } from '../../events/docera-subscribe.decorator';
import { APPROVAL_EXCHANGE } from '../../events/exchanges';
import { AuditService } from '../audit.service';
import { AuditAction } from '../../../database/enums/audit-action.enum';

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

  @DoceraSubscribe({
    exchange: APPROVAL_EXCHANGE,
    routingKey: 'approval.workflow.created',
    queue: 'approval.workflow.created.audit',
  })
  public async handle(event: ApprovalWorkflowCreatedEvent): Promise<void> {
    await this.auditService.log({
      organizationId: event.organizationId,
      action: AuditAction.CREATE,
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
