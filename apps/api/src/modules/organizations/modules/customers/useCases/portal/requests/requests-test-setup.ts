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
import { createServiceFlow } from '../../../../../../../../tests/factories/service-flow.factory';
import { createServiceFlowStep } from '../../../../../../../../tests/factories/service-flow-step.factory';
import { createServiceFlowStepDocument } from '../../../../../../../../tests/factories/service-flow-step-document.factory';
import { createCustomerServiceFlow } from '../../../../../../../../tests/factories/customer-service-flow.factory';
import { createCustomerServiceFlowStep } from '../../../../../../../../tests/factories/customer-service-flow-step.factory';
import CustomerDocument from '../../../../../../../database/models/customer-document.model';
import CustomerServiceFlowStepDocument from '../../../../../../../database/models/customer-service-flow-step-document.model';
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

/**
 * Ties the request to a serviço step's expected document and records `file`
 * as what satisfies it (as the portal submit does), plus a second expected
 * document of the same step satisfied by an unrelated document.
 */
export async function linkRequestToServiceStep(
  s: Awaited<ReturnType<typeof setupRequest>>,
) {
  const flow = await createServiceFlow({
    data: { organizationId: s.organization.id, createdByMemberId: s.member.id },
  });
  const step = await createServiceFlowStep({
    data: { serviceFlowId: flow.id, createdByMemberId: s.member.id },
  });
  const expected = await createServiceFlowStepDocument({
    data: { stepId: step.id, name: 'RG', createdByMemberId: s.member.id },
  });
  const otherExpected = await createServiceFlowStepDocument({
    data: { stepId: step.id, name: 'CPF', createdByMemberId: s.member.id },
  });
  const cFlow = await createCustomerServiceFlow({
    data: {
      customerId: s.customer.id,
      serviceFlowId: flow.id,
      name: 'Abertura',
    },
  });
  const cStep = await createCustomerServiceFlowStep({
    data: { customerServiceFlowId: cFlow.id, serviceFlowStepId: step.id },
  });
  await s.request.update({
    customerServiceFlowId: cFlow.id,
    customerServiceFlowStepId: cStep.id,
    serviceFlowStepDocumentId: expected.id,
  });
  const link = await CustomerServiceFlowStepDocument.create({
    customerServiceFlowStepId: cStep.id,
    serviceFlowStepDocumentId: expected.id,
    documentId: s.file.document.id,
    versionId: s.file.v1.id,
  } as any);
  const unrelated = await linkNewDocument(s);
  const otherLink = await CustomerServiceFlowStepDocument.create({
    customerServiceFlowStepId: cStep.id,
    serviceFlowStepDocumentId: otherExpected.id,
    documentId: unrelated.document.id,
    versionId: unrelated.v1.id,
  } as any);
  return { cStep, link, otherLink };
}
