import CustomerServiceFlow, {
  CustomerServiceFlowAttributes,
} from '../../src/database/models/customer-service-flow.model';

export const buildCustomerServiceFlow = ({
  data,
}: {
  data?: Partial<CustomerServiceFlowAttributes>;
} = {}) => {
  return CustomerServiceFlow.build({
    customerId: data?.customerId || '',
    serviceFlowId: data?.serviceFlowId || '',
    name: data?.name || 'Test Customer Service Flow',
    currentStepId: data?.currentStepId || null,
    deletedAt: data?.deletedAt || null,
    ...data,
  });
};

export const createCustomerServiceFlow = async ({
  data,
}: {
  data?: Partial<CustomerServiceFlowAttributes>;
} = {}) => {
  return await buildCustomerServiceFlow({ data }).save();
};

