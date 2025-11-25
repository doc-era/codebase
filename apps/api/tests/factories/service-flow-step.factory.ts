import ServiceFlowStep, {
  ServiceFlowStepAttributes,
} from '../../src/database/models/service-flow-step.model';

export const buildServiceFlowStep = ({
  data,
}: {
  data?: Partial<ServiceFlowStepAttributes>;
} = {}) => {
  return ServiceFlowStep.build({
    serviceFlowId: data?.serviceFlowId || '',
    name: 'Test Step',
    description: null,
    lexorank: data?.lexorank || 'a0',
    isActive: true,
    createdByMemberId: data?.createdByMemberId || '',
    ...data,
  });
};

export const createServiceFlowStep = async ({
  data,
}: {
  data?: Partial<ServiceFlowStepAttributes>;
} = {}) => {
  return await buildServiceFlowStep({ data }).save();
};

