import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../../database/models/customer.model';
import CustomerSettings from '../../../../../../../database/models/customer-settings.model';
import CustomerTask, {
  CustomerTaskStatus,
} from '../../../../../../../database/models/customer-task.model';
import Document from '../../../../../../../database/models/document.model';
import OrganizationMember from '../../../../../../../database/models/organization-member.model';
import { AuditService } from '../../../../../../audit/audit.service';
import { AuditAction } from '../../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from '../../get-current-member.useCase';
import { assertPortalEnabled } from '../portal-document-sharing';
import { findCustomerOrFail } from '../requests/document-request.shared';
import {
  assertOpen,
  CustomerTaskResponse,
  lockTaskOrFail,
  serializeTasks,
} from './customer-task.shared';

type Params = {
  organizationId: string;
  customerId: string;
  taskId: string;
  userId: string;
};

/**
 * Cancels an open task; it ends the series (no next task is created). When
 * the task already has successors (the reminder job rolls an overdue
 * repeating task forward and leaves it open), the open ones are cancelled
 * too, so cancelling any open task of a series ends the repetition.
 */
@Injectable()
export class CancelCustomerTaskUseCase
  implements IUseCase<Params, CustomerTaskResponse>
{
  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerSettings)
    private readonly settingsModel: typeof CustomerSettings,
    @InjectModel(CustomerTask)
    private readonly taskModel: typeof CustomerTask,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<CustomerTaskResponse> {
    const { organizationId, customerId, userId } = params;
    return this.sequelize.transaction(async (transaction) => {
      const memberId = await this.getCurrentMemberUseCase.execute(
        { userId, organizationId },
        transaction,
      );
      await findCustomerOrFail(
        this.customerModel,
        organizationId,
        customerId,
        transaction,
      );
      await assertPortalEnabled(
        this.settingsModel,
        organizationId,
        transaction,
      );
      const task = await lockTaskOrFail(this.taskModel, params, transaction);
      assertOpen(task);

      await task.update(
        { status: CustomerTaskStatus.CANCELLED, cancelledAt: new Date() },
        { transaction },
      );
      const cancelledNextTaskIds = await this.cancelOpenSuccessors(
        task,
        transaction,
      );

      await this.auditService.log(
        {
          organizationId,
          userId,
          memberId,
          action: AuditAction.CANCEL,
          resourceType: AuditResourceType.CUSTOMER,
          resourceId: customerId,
          metadata: {
            details: {
              task: 'cancelled',
              taskId: task.id,
              title: task.title,
              ...(cancelledNextTaskIds.length ? { cancelledNextTaskIds } : {}),
            },
          },
        },
        transaction,
      );

      const [response] = await serializeTasks(
        {
          documentModel: this.documentModel,
          memberModel: this.memberModel,
          customerModel: this.customerModel,
        },
        organizationId,
        customerId,
        [task],
        transaction,
      );
      return response;
    });
  }

  /** Follows `next_task_id` from `task`, cancelling each open successor (locked). */
  private async cancelOpenSuccessors(
    task: CustomerTask,
    transaction: Transaction,
  ): Promise<string[]> {
    const cancelled: string[] = [];
    const seen = new Set([task.id]);
    let nextId = task.nextTaskId;
    while (nextId && !seen.has(nextId)) {
      seen.add(nextId);
      const next = await this.taskModel.findOne({
        where: {
          id: nextId,
          organizationId: task.organizationId,
          customerId: task.customerId,
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!next) break;
      if (next.status === CustomerTaskStatus.OPEN) {
        await next.update(
          { status: CustomerTaskStatus.CANCELLED, cancelledAt: new Date() },
          { transaction },
        );
        cancelled.push(next.id);
      }
      nextId = next.nextTaskId;
    }
    return cancelled;
  }
}
