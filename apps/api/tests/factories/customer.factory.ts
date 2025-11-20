import Customer, {
  CustomerAttributes,
} from '../../src/database/models/customer.model';

export const buildCustomer = ({
  data,
}: {
  data?: Partial<CustomerAttributes>;
} = {}) => {
  return Customer.build({
    organizationId: data?.organizationId || '',
    name: 'Test Customer',
    email: null,
    phone: null,
    document: null,
    isActive: true,
    metadata: {},
    createdByMemberId: data?.createdByMemberId || '',
    ...data,
  });
};

export const createCustomer = async ({
  data,
}: {
  data?: Partial<CustomerAttributes>;
} = {}) => {
  return await buildCustomer({ data }).save();
};

