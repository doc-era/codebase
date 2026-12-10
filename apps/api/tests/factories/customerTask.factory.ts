import { randomUUID } from 'crypto';
import CustomerTask, {
  CustomerTaskAttributes,
  CustomerTaskRecurrence,
  CustomerTaskStatus,
} from '../../src/database/models/customer-task.model';

export const createCustomerTask = async ({
  organizationId,
  customerId,
  createdByMemberId,
  data,
}: {
  organizationId: string;
  customerId: string;
  createdByMemberId: string;
  data?: Partial<CustomerTaskAttributes>;
}): Promise<CustomerTask> => {
  const id = data?.id ?? randomUUID();
  return CustomerTask.create({
    organizationId,
    customerId,
    createdByMemberId,
    title: 'Enviar extrato bancário',
    description: null,
    dueDate: '2027-01-15',
    recurrence: CustomerTaskRecurrence.NONE,
    status: CustomerTaskStatus.OPEN,
    seriesId: id,
    ...data,
    id,
  } as CustomerTaskAttributes);
};
