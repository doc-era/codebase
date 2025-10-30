import { Injectable } from '@nestjs/common';
import { RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';
import { APPROVAL_EXCHANGE } from '../../events/exchanges';
import { AuditService } from '../audit.service';
import { InjectModel } from '@nestjs/sequelize';
import { ApprovalAction } from '../../../database/models/approval-action.model';
import { OrganizationMember } from '../../../database/models/organization-member.model';
import { AuditAction } from '../../../database/enums/audit-action.enum';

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
  constructor(
    private readonly auditService: AuditService,
    @InjectModel(ApprovalAction)
    private readonly approvalActionModel: typeof ApprovalAction,
  ) {}

  @RabbitSubscribe({
    exchange: APPROVAL_EXCHANGE,
    routingKey: 'approval.step.completed',
    queue: 'approval.step.completed.audit',
  })
  public async handle(event: ApprovalStepCompletedEvent): Promise<void> {
    const action =
      event.status === 'approved' ? AuditAction.APPROVE : AuditAction.REJECT;

    // Find the approval action to get the member who performed the action
    const approvalAction = await this.approvalActionModel.findOne({
      where: {
        approvalWorkflowStepId: event.stepId,
      },
      include: [
        {
          model: OrganizationMember,
          as: 'approver',
        },
      ],
      order: [['actionAt', 'DESC']],
    });

    await this.auditService.log({
      organizationId: event.organizationId,
      userId: approvalAction?.approver?.userId || null,
      memberId: approvalAction?.approverMemberId || null,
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
