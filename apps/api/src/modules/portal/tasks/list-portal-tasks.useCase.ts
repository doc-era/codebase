import { Injectable } from '@nestjs/common';
import { Op } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import CustomerDocument from '../../../database/models/customer-document.model';
import CustomerTask, {
  CustomerTaskRecurrence,
  CustomerTaskStatus,
} from '../../../database/models/customer-task.model';
import {
  isOverdue,
  todayForTasks,
} from '../../organizations/modules/customers/services/task-dates';
import { sortTasks } from '../../organizations/modules/customers/useCases/portal/tasks/customer-task.shared';
import { portalSharedDocumentsQuery } from '../documents/portal-shared-documents';
import type { PortalSession } from '../auth/portal-jwt.strategy';

type Params = { session: PortalSession };

export type PortalTaskItem = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string;
  recurrence: CustomerTaskRecurrence;
  status: 'open' | 'done';
  overdue: boolean;
  document: { id: string; name: string } | null;
  completedAt: Date | null;
};

type Response = { items: PortalTaskItem[] };

const DONE_WINDOW_DAYS = 90;

/**
 * The session client's tasks: open ones by due date, then the ones done in
 * the last 90 days, newest first. Cancelled tasks are hidden. A task's
 * document shows only while it is shared in the portal with this client.
 */
@Injectable()
export class ListPortalTasksUseCase implements IUseCase<Params, Response> {
  public async execute({ session }: Params): Promise<Response> {
    const since = new Date(Date.now() - DONE_WINDOW_DAYS * 24 * 3600 * 1000);
    const tasks = await CustomerTask.findAll({
      where: {
        organizationId: session.organizationId,
        customerId: session.customerId,
        [Op.or]: [
          { status: CustomerTaskStatus.OPEN },
          {
            status: CustomerTaskStatus.DONE,
            completedAt: { [Op.gte]: since },
          },
        ],
      },
    });

    const documentIds = [
      ...new Set(tasks.map((t) => t.documentId).filter(Boolean)),
    ] as string[];
    const links = documentIds.length
      ? ((await CustomerDocument.findAll(
          portalSharedDocumentsQuery(
            session.organizationId,
            session.customerId,
            { documentIds },
          ),
        )) as Array<
          CustomerDocument & { document: { id: string; name: string } }
        >)
      : [];
    const visible = new Map(links.map((l) => [l.documentId, l.document]));

    const today = todayForTasks();
    return {
      items: sortTasks(tasks).map((t) => {
        const doc = t.documentId ? visible.get(t.documentId) : undefined;
        return {
          id: t.id,
          title: t.title,
          description: t.description,
          dueDate: t.dueDate,
          recurrence: t.recurrence,
          status: t.status as 'open' | 'done',
          overdue: isOverdue(t, today),
          document: doc ? { id: doc.id, name: doc.name } : null,
          completedAt: t.completedAt,
        };
      }),
    };
  }
}
