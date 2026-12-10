import * as bcrypt from 'bcrypt';
import CustomerAccount, {
  CustomerAccountStatus,
} from '../../src/database/models/customer-account.model';

export const createCustomerAccount = async ({
  organizationId,
  customerId,
  status = 'active',
  password = 'Senha@12345',
  email,
  data,
}: {
  organizationId: string;
  customerId: string;
  status?: CustomerAccountStatus;
  password?: string | null;
  email?: string;
  data?: Partial<CustomerAccount>;
}) => {
  return CustomerAccount.create({
    organizationId,
    customerId,
    email: email ?? `cliente-${customerId.slice(0, 8)}@example.com`,
    passwordHash: password ? await bcrypt.hash(password, 4) : null,
    status,
    invitedAt: new Date(),
    activatedAt: status === 'active' ? new Date() : null,
    ...data,
  } as any);
};
