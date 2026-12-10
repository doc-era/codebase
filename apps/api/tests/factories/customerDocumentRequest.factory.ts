import CustomerDocumentRequest, {
  CustomerDocumentRequestAttributes,
  CustomerDocumentRequestStatus,
} from '../../src/database/models/customer-document-request.model';
import CustomerDocumentRequestFile, {
  CustomerDocumentRequestFileAttributes,
} from '../../src/database/models/customer-document-request-file.model';

export const createCustomerDocumentRequest = async ({
  organizationId,
  customerId,
  data,
}: {
  organizationId: string;
  customerId: string;
  data?: Partial<CustomerDocumentRequestAttributes>;
}): Promise<CustomerDocumentRequest> => {
  return CustomerDocumentRequest.create({
    organizationId,
    customerId,
    title: 'Comprovante de residência',
    description: null,
    dueDate: null,
    status: CustomerDocumentRequestStatus.PENDING,
    ...data,
  } as CustomerDocumentRequestAttributes);
};

export const createCustomerDocumentRequestFile = async (
  data: Pick<
    CustomerDocumentRequestFileAttributes,
    'requestId' | 'documentId' | 'versionId'
  >,
): Promise<CustomerDocumentRequestFile> => {
  return CustomerDocumentRequestFile.create(
    data as CustomerDocumentRequestFileAttributes,
  );
};
