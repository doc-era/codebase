import ServiceFlowStepDependency, {
  ServiceFlowStepDependencyAttributes,
} from '../../src/database/models/service-flow-step-dependency.model';

export const buildServiceFlowStepDependency = ({
  data,
}: {
  data?: Partial<ServiceFlowStepDependencyAttributes>;
} = {}) => {
  return ServiceFlowStepDependency.build({
    stepId: data?.stepId || '',
    dependsOnStepId: data?.dependsOnStepId || '',
    ...data,
  });
};

export const createServiceFlowStepDependency = async ({
  data,
}: {
  data?: Partial<ServiceFlowStepDependencyAttributes>;
} = {}) => {
  return await buildServiceFlowStepDependency({ data }).save();
};

