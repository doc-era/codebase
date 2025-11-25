import ServiceFlow, {
  ServiceFlowAttributes,
} from '../../src/database/models/service-flow.model';

export const buildServiceFlow = ({
  data,
}: {
  data?: Partial<ServiceFlowAttributes>;
} = {}) => {
  return ServiceFlow.build({
    organizationId: data?.organizationId || '',
    name: 'Test Service Flow',
    description: null,
    isActive: true,
    createdByMemberId: data?.createdByMemberId || '',
    ...data,
  });
};

export const createServiceFlow = async ({
  data,
}: {
  data?: Partial<ServiceFlowAttributes>;
} = {}) => {
  return await buildServiceFlow({ data }).save();
};

