import CustomerServiceFlowStep, {
  CustomerServiceFlowStepAttributes,
} from '../../src/database/models/customer-service-flow-step.model';

export const buildCustomerServiceFlowStep = ({
  data,
}: {
  data?: Partial<CustomerServiceFlowStepAttributes>;
} = {}) => {
  return CustomerServiceFlowStep.build({
    customerServiceFlowId: data?.customerServiceFlowId || '',
    serviceFlowStepId: data?.serviceFlowStepId || '',
    deletedAt: data?.deletedAt || null,
    ...data,
  });
};

export const createCustomerServiceFlowStep = async ({
  data,
}: {
  data?: Partial<CustomerServiceFlowStepAttributes>;
} = {}) => {
  return await buildCustomerServiceFlowStep({ data }).save();
};

