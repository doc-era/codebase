import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../../shared/i18n/app.exception';
import { Transaction } from 'sequelize';
import Customer from '../../../../../../../database/models/customer.model';
import CustomerDocument from '../../../../../../../database/models/customer-document.model';
import CustomerTask, {
  CustomerTaskRecurrence,
  CustomerTaskStatus,
} from '../../../../../../../database/models/customer-task.model';
import Document from '../../../../../../../database/models/document.model';
import OrganizationMember from '../../../../../../../database/models/organization-member.model';
import User from '../../../../../../../database/models/user.model';
import {
  isOverdue,
  nextDueDate,
  todayForTasks,
} from '../../../services/task-dates';
import { CheckDocumentAccessUseCase } from '../../../../documents/useCases/check-document-access.useCase';
import { ShareCustomerDocumentUseCase } from '../share-customer-document.useCase';

export const TASK_NOT_OPEN = 'errors.portal.tasks.notOpen';
export const INVALID_TASK_DOCUMENT = 'errors.customers.chooseClientDocument';

export type CustomerTaskResponse = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string;
  recurrence: CustomerTaskRecurrence;
  status: CustomerTaskStatus;
  overdue: boolean;
  document: { id: string; name: string } | null;
  completedAt: Date | null;
  completedBy: { type: 'member' | 'customer'; name: string } | null;
  createdAt: Date;
  seriesId: string;
  nextTaskId: string | null;
};

/** Valid calendar day 'YYYY-MM-DD'. */
export function isValidCalendarDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Locks the task row; 404 unless it is this organization's and client's. */
export async function lockTaskOrFail(
  taskModel: typeof CustomerTask,
  params: { organizationId: string; customerId: string; taskId: string },
  transaction: Transaction,
): Promise<CustomerTask> {
  const task = await taskModel.findOne({
    where: {
      id: params.taskId,
      organizationId: params.organizationId,
      customerId: params.customerId,
    },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!task) {
    throw new AppException(
      HttpStatus.NOT_FOUND,
      'errors.portal.tasks.taskNotFound',
    );
  }
  return task;
}

export function assertOpen(task: CustomerTask): void {
  if (task.status !== CustomerTaskStatus.OPEN) {
    throw new AppException(HttpStatus.CONFLICT, TASK_NOT_OPEN);
  }
}

/**
 * Creates the next task of a repeating series once `task` is done, and links
 * it through `next_task_id`. Self-guarding: it re-selects the task row
 * FOR UPDATE inside `transaction` and returns null when the task is a one-off
 * or already has a next task, whatever the (possibly stale) `task` instance
 * says. So completing twice, concurrently, or after the reminder job rolled
 * the series never makes a second one. (The UNIQUE `next_task_id` index does
 * not cover this: a second next task would get its own id.) On success the
 * `task` instance is updated with the new `nextTaskId`.
 */
export async function createNextTaskIfRepeating(
  task: CustomerTask,
  transaction: Transaction,
): Promise<CustomerTask | null> {
  const current = await CustomerTask.findOne({
    where: {
      id: task.id,
      organizationId: task.organizationId,
      customerId: task.customerId,
    },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!current) return null;
  if (current.nextTaskId) {
    task.nextTaskId = current.nextTaskId;
    return null;
  }
  if (current.recurrence === CustomerTaskRecurrence.NONE) return null;
  // Anchor day = the day of month of the series' first task (the current
  // task's own day when that one no longer exists).
  const first =
    current.seriesId === current.id
      ? current
      : await CustomerTask.findOne({
          where: {
            id: current.seriesId,
            organizationId: current.organizationId,
            customerId: current.customerId,
          },
          attributes: ['id', 'dueDate'],
          transaction,
        });
  const anchorDay = Number((first ?? current).dueDate.slice(8, 10));

  const next = await CustomerTask.create(
    {
      organizationId: current.organizationId,
      customerId: current.customerId,
      title: current.title,
      description: current.description,
      dueDate: nextDueDate(current.dueDate, current.recurrence, anchorDay),
      recurrence: current.recurrence,
      status: CustomerTaskStatus.OPEN,
      documentId: current.documentId,
      seriesId: current.seriesId,
      createdByMemberId: current.createdByMemberId,
    } as any,
    { transaction },
  );
  await current.update({ nextTaskId: next.id }, { transaction });
  task.nextTaskId = next.id;
  return next;
}

/**
 * True when `documentId` is a live document of the organization linked to
 * this client.
 */
export async function isClientDocument(
  models: {
    documentModel: typeof Document;
    customerDocumentModel: typeof CustomerDocument;
  },
  organizationId: string,
  customerId: string,
  documentId: string,
  transaction: Transaction,
): Promise<boolean> {
  // Default scope leaves out trashed documents.
  const document = await models.documentModel.findOne({
    where: { id: documentId, organizationId },
    attributes: ['id'],
    transaction,
  });
  if (!document) return false;
  const link = await models.customerDocumentModel.findOne({
    where: { customerId, documentId },
    attributes: ['id'],
    transaction,
  });
  return !!link;
}

/**
 * Validates a document a member attaches to a task (the client's, live, and
 * visible to the member) and shares it in the portal when it is not yet.
 * 400 "Escolha um documento do cliente" otherwise.
 */
export async function attachDocumentOrFail(
  deps: {
    documentModel: typeof Document;
    customerDocumentModel: typeof CustomerDocument;
    checkDocumentAccess: CheckDocumentAccessUseCase;
    shareDocument: ShareCustomerDocumentUseCase;
  },
  params: {
    organizationId: string;
    customerId: string;
    documentId: string;
    userId: string;
  },
  transaction: Transaction,
): Promise<void> {
  const { organizationId, customerId, documentId, userId } = params;
  const ok = await isClientDocument(
    deps,
    organizationId,
    customerId,
    documentId,
    transaction,
  );
  if (!ok)
    throw new AppException(HttpStatus.BAD_REQUEST, INVALID_TASK_DOCUMENT);
  const access = await deps.checkDocumentAccess.execute(
    { organizationId, documentId, userId },
    transaction,
  );
  if (!access.hasAccess)
    throw new AppException(HttpStatus.BAD_REQUEST, INVALID_TASK_DOCUMENT);

  const link = await deps.customerDocumentModel.findOne({
    where: { customerId, documentId },
    attributes: ['id', 'visibleInPortal'],
    transaction,
  });
  if (!link?.visibleInPortal) {
    await deps.shareDocument.execute(
      { organizationId, customerId, documentId, userId },
      transaction,
    );
  }
}

export async function serializeTasks(
  models: {
    documentModel: typeof Document;
    memberModel: typeof OrganizationMember;
    customerModel: typeof Customer;
  },
  organizationId: string,
  customerId: string,
  tasks: CustomerTask[],
  transaction?: Transaction,
): Promise<CustomerTaskResponse[]> {
  if (tasks.length === 0) return [];
  const today = todayForTasks();

  const documentIds = [
    ...new Set(tasks.map((t) => t.documentId).filter(Boolean)),
  ] as string[];
  const memberIds = [
    ...new Set(tasks.map((t) => t.completedByMemberId).filter(Boolean)),
  ] as string[];
  const needsCustomer = tasks.some((t) => t.completedByCustomerAccountId);

  const [documents, members, customer] = await Promise.all([
    documentIds.length
      ? models.documentModel.findAll({
          where: { id: documentIds, organizationId },
          attributes: ['id', 'name'],
          transaction,
        })
      : ([] as Document[]),
    memberIds.length
      ? models.memberModel.findAll({
          where: { id: memberIds, organizationId },
          attributes: ['id'],
          include: [{ model: User, attributes: ['firstName', 'lastName'] }],
          transaction,
        })
      : ([] as OrganizationMember[]),
    needsCustomer
      ? models.customerModel.findOne({
          where: { id: customerId, organizationId },
          attributes: ['id', 'name'],
          transaction,
        })
      : null,
  ]);
  const docById = new Map(documents.map((d) => [d.id, d]));
  const memberName = new Map(
    members.map((m) => [
      m.id,
      [m.user?.firstName, m.user?.lastName].filter(Boolean).join(' '),
    ]),
  );

  const response = tasks.map((t): CustomerTaskResponse => {
    const doc = t.documentId ? docById.get(t.documentId) : null;
    let completedBy: CustomerTaskResponse['completedBy'] = null;
    if (t.completedByMemberId) {
      completedBy = {
        type: 'member',
        name: memberName.get(t.completedByMemberId) ?? '',
      };
    } else if (t.completedByCustomerAccountId) {
      completedBy = {
        type: 'customer',
        name: `${customer?.name ?? ''} (portal)`,
      };
    }
    return {
      id: t.id,
      title: t.title,
      description: t.description,
      dueDate: t.dueDate,
      recurrence: t.recurrence,
      status: t.status,
      overdue: isOverdue(t, today),
      document: doc ? { id: doc.id, name: doc.name } : null,
      completedAt: t.completedAt,
      completedBy,
      createdAt: t.createdAt,
      seriesId: t.seriesId,
      nextTaskId: t.nextTaskId,
    };
  });
  return response;
}

/** Open first by due date, then done/cancelled newest first. */
export function sortTasks(tasks: CustomerTask[]): CustomerTask[] {
  const closedAt = (t: CustomerTask) =>
    (t.completedAt ?? t.cancelledAt ?? t.updatedAt ?? t.createdAt).getTime();
  return [...tasks].sort((a, b) => {
    const aOpen = a.status === CustomerTaskStatus.OPEN;
    const bOpen = b.status === CustomerTaskStatus.OPEN;
    if (aOpen !== bOpen) return aOpen ? -1 : 1;
    if (aOpen) {
      return (
        a.dueDate.localeCompare(b.dueDate) ||
        a.createdAt.getTime() - b.createdAt.getTime()
      );
    }
    return closedAt(b) - closedAt(a);
  });
}
