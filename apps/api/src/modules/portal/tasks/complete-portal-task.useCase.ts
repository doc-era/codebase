import { Injectable, Logger } from '@nestjs/common';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import Customer from '../../../database/models/customer.model';
import { CustomerTaskStatus } from '../../../database/models/customer-task.model';
import { AuditAction } from '../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../database/enums/audit-resource-type.enum';
import { NotificationType } from '../../../database/enums/notification-type.enum';
import { portalCreatorName } from '../../../shared/utils/content-creator';
import { AuditService } from '../../audit/audit.service';
import { listMemberIdsWithPermission } from '../../organizations/guards/list-member-ids-with-permission';
import {
  assertOpen,
  createNextTaskIfRepeating,
} from '../../organizations/modules/customers/useCases/portal/tasks/customer-task.shared';
import { CreateNotificationUseCase } from '../../organizations/modules/notifications/useCases/create-notification.useCase';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import { findPortalTaskOrFail } from './portal-task-access';

type Params = { session: PortalSession; taskId: string };
type Response = { status: 'done' };
type Completed = { taskId: string; title: string; customerName: string };

/**
 * The client marks one of their open tasks as done; a repeating task gets its
 * next one. Members holding `customers.portal_share` are notified in-app
 * after commit.
 */
@Injectable()
export class CompletePortalTaskUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(CompletePortalTaskUseCase.name);

  constructor(
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly createNotificationUseCase: CreateNotificationUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const completed = await this.sequelize.transaction((transaction) =>
      this.complete(params, transaction),
    );
    await this.notifyMembers(params.session, completed);
    return { status: 'done' };
  }

  private async complete(
    { session, taskId }: Params,
    transaction: Transaction,
  ): Promise<Completed> {
    // Locked: a concurrent completion waits, then finds the task not open
    const task = await findPortalTaskOrFail(session, taskId, transaction);
    assertOpen(task);

    await task.update(
      {
        status: CustomerTaskStatus.DONE,
        completedAt: new Date(),
        completedByMemberId: null,
        completedByCustomerAccountId: session.accountId,
      },
      { transaction },
    );
    await createNextTaskIfRepeating(task, transaction);

    const customer = (await Customer.findOne({
      where: { id: session.customerId, organizationId: session.organizationId },
      attributes: ['id', 'name'],
      transaction,
    }))!;

    await this.auditService.log(
      {
        organizationId: session.organizationId,
        customerAccountId: session.accountId,
        actor: {
          type: 'external',
          id: session.accountId,
          name: portalCreatorName(customer.name),
        },
        action: AuditAction.EDIT,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: session.customerId,
        metadata: {
          details: { task: 'completed', taskId: task.id, title: task.title },
        },
      },
      transaction,
    );
    return { taskId: task.id, title: task.title, customerName: customer.name };
  }

  private async notifyMembers(
    session: PortalSession,
    completed: Completed,
  ): Promise<void> {
    // Committed: a notification failure must not turn the completion into a 500
    let memberIds: string[] = [];
    try {
      memberIds = await listMemberIdsWithPermission(
        session.organizationId,
        'customers.portal_share',
      );
    } catch (error) {
      this.logNotifyError(completed.taskId, error);
      return;
    }
    for (const memberId of memberIds) {
      try {
        await this.createNotificationUseCase.execute({
          organizationId: session.organizationId,
          type: NotificationType.TASK_COMPLETED,
          messageKey: 'notifications.portal.taskCompleted',
          messageParams: {
            customerName: completed.customerName,
            taskTitle: completed.title,
          },
          metadata: {
            customerId: session.customerId,
            taskId: completed.taskId,
          },
          targetMemberId: memberId,
          isSystem: true,
          dedupKey: `task-completed:${completed.taskId}:${memberId}`,
        });
      } catch (error) {
        this.logNotifyError(completed.taskId, error);
      }
    }
  }

  private logNotifyError(taskId: string, error: unknown): void {
    this.logger.error(
      `Failed to notify members that task ${taskId} was completed`,
      error instanceof Error ? error.stack : String(error),
    );
  }
}
