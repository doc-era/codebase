import CustomerServiceFlowStepDocument, {
  CustomerServiceFlowStepDocumentAttributes,
} from '../../src/database/models/customer-service-flow-step-document.model';

export const buildCustomerServiceFlowStepDocument = ({
  data,
}: {
  data?: Partial<CustomerServiceFlowStepDocumentAttributes>;
} = {}) => {
  return CustomerServiceFlowStepDocument.build({
    customerServiceFlowStepId: data?.customerServiceFlowStepId || '',
    serviceFlowStepDocumentId: data?.serviceFlowStepDocumentId || '',
    documentId: data?.documentId || '',
    versionId: data?.versionId || '',
    ...data,
  });
};

export const createCustomerServiceFlowStepDocument = async ({
  data,
}: {
  data?: Partial<CustomerServiceFlowStepDocumentAttributes>;
} = {}) => {
  return await buildCustomerServiceFlowStepDocument({ data }).save();
};

