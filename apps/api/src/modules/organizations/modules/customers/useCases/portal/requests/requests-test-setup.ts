import { createCustomerAccount } from '../../../../../../../../tests/factories/customerAccount.factory';
import {
  setupPortalOrg,
  linkNewDocument,
} from '../../../../../../../../tests/helpers/portal';
import { createDocumentFolder } from '../../../../../../../../tests/factories/documentFolder.factory';
import {
  createCustomerDocumentRequest,
  createCustomerDocumentRequestFile,
} from '../../../../../../../../tests/factories/customerDocumentRequest.factory';
import CustomerDocument from '../../../../../../../database/models/customer-document.model';
import { CustomerDocumentRequestStatus } from '../../../../../../../database/models/customer-document-request.model';

/** Org with an active portal client, a folder and (optionally) a submitted request with one visible file. */
export async function setupRequest(
  statusName: `${CustomerDocumentRequestStatus}` = 'pending',
) {
  const s = await setupPortalOrg();
  const root = await createDocumentFolder({
    data: {
      organizationId: s.organization.id,
      createdByUserId: s.user.id,
      name: 'Cliente',
    },
  });
  await s.customer.update({ folderId: root.id });
  await createCustomerAccount({
    organizationId: s.organization.id,
    customerId: s.customer.id,
  });
  const request = await createCustomerDocumentRequest({
    organizationId: s.organization.id,
    customerId: s.customer.id,
    data: {
      status: statusName as CustomerDocumentRequestStatus,
      title: 'Contrato',
      targetFolderId: root.id,
      submittedAt: statusName === 'submitted' ? new Date() : null,
    },
  });
  const file = await linkNewDocument(s);
  await CustomerDocument.update(
    { visibleInPortal: true, portalVersionId: file.v1.id },
    { where: { documentId: file.document.id } },
  );
  await createCustomerDocumentRequestFile({
    requestId: request.id,
    documentId: file.document.id,
    versionId: file.v1.id,
  });
  return { ...s, root, request, file };
}

export const params = (
  s: Awaited<ReturnType<typeof setupRequest>>,
  extra = {},
) => ({
  organizationId: s.organization.id,
  customerId: s.customer.id,
  requestId: s.request.id,
  userId: s.user.id,
  reason: 'Ilegível',
  ...extra,
});
