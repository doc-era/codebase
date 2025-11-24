import ServiceFlowStepDocument, {
  ServiceFlowStepDocumentAttributes,
} from '../../src/database/models/service-flow-step-document.model';

export const buildServiceFlowStepDocument = ({
  data,
}: {
  data?: Partial<ServiceFlowStepDocumentAttributes>;
} = {}) => {
  return ServiceFlowStepDocument.build({
    stepId: data?.stepId || '',
    name: 'Test Document',
    isRequired: false,
    createdByMemberId: data?.createdByMemberId || '',
    ...data,
  });
};

export const createServiceFlowStepDocument = async ({
  data,
}: {
  data?: Partial<ServiceFlowStepDocumentAttributes>;
} = {}) => {
  return await buildServiceFlowStepDocument({ data }).save();
};

