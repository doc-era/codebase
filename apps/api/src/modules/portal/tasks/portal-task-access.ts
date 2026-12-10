import { NotFoundException } from '@nestjs/common';
import { Op, Transaction } from 'sequelize';
import CustomerTask, {
  CustomerTaskStatus,
} from '../../../database/models/customer-task.model';
import type { PortalSession } from '../auth/portal-jwt.strategy';

/**
 * The session client's task, or 404 (same answer for another client's or
 * organization's task and for a cancelled one, which the client no longer
 * sees). With a transaction the row is locked.
 */
export async function findPortalTaskOrFail(
  session: PortalSession,
  taskId: string,
  transaction?: Transaction,
): Promise<CustomerTask> {
  const task = await CustomerTask.findOne({
    where: {
      id: taskId,
      organizationId: session.organizationId,
      customerId: session.customerId,
      status: { [Op.ne]: CustomerTaskStatus.CANCELLED },
    },
    transaction,
    ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}),
  });
  if (!task) {
    throw new NotFoundException('Tarefa não encontrada');
  }
  return task;
}
