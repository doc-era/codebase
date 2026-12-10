import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createCustomer } from '../../../../tests/factories/customer.factory';
import { createCustomerDocumentRequest } from '../../../../tests/factories/customerDocumentRequest.factory';
import { createCustomerDocumentRequestFile } from '../../../../tests/factories/customerDocumentRequest.factory';
import { linkNewDocument } from '../../../../tests/helpers/portal';
import { setupPortalRequest } from '../../../../tests/helpers/portal-requests';
import CustomerDocument from '../../../database/models/customer-document.model';
import CustomerDocumentRequest, {
  CustomerDocumentRequestStatus,
} from '../../../database/models/customer-document-request.model';
import { ListPortalRequestsUseCase } from './list-portal-requests.useCase';

describe('ListPortalRequestsUseCase', () => {
  let module: TestingModule;
  let useCase: ListPortalRequestsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListPortalRequestsUseCase],
    }).compile();
    useCase = module.get(ListPortalRequestsUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  it("lists this client's requests: pending first by due date, then the rest newest first; no cancelled", async () => {
    const s = await setupPortalRequest({ dueDate: null });
    const make = (title: string, data: Record<string, unknown>) =>
      createCustomerDocumentRequest({
        organizationId: s.organization.id,
        customerId: s.customer.id,
        data: { title, ...data } as any,
      });
    const late = await make('Prazo depois', { dueDate: '2999-03-01' });
    const soon = await make('Prazo antes', { dueDate: '2999-01-01' });
    const oldSubmitted = await make('Enviado antes', {
      status: CustomerDocumentRequestStatus.SUBMITTED,
      submittedAt: new Date('2026-01-02'),
    });
    const newAccepted = await make('Aceito depois', {
      status: CustomerDocumentRequestStatus.ACCEPTED,
    });
    await CustomerDocumentRequest.update(
      { createdAt: new Date('2026-01-01') } as any,
      { where: { id: oldSubmitted.id }, silent: true },
    );
    await make('Cancelado', {
      status: CustomerDocumentRequestStatus.CANCELLED,
    });

    // another client of the same organization
    const sibling = await createCustomer({
      data: {
        organizationId: s.organization.id,
        name: 'Outro',
        document: '11222333000181',
        createdByMemberId: s.member.id,
      },
    });
    await createCustomerDocumentRequest({
      organizationId: s.organization.id,
      customerId: sibling.id,
    });

    const res = await useCase.execute({ session: s.session });

    expect(res.items.map((i) => i.title)).toEqual([
      soon.title,
      late.title,
      s.request.title, // pending without a due date
      newAccepted.title,
      oldSubmitted.title,
    ]);
    expect(res.items[0]).toEqual({
      id: soon.id,
      title: 'Prazo antes',
      description: null,
      dueDate: '2999-01-01',
      status: 'pending',
      rejectionReason: null,
      createdAt: expect.any(Date),
      submittedAt: null,
      files: [],
    });
  });

  it('shows only the submitted files the client can still see', async () => {
    const s = await setupPortalRequest({
      status: CustomerDocumentRequestStatus.SUBMITTED,
    });
    const visible = await linkNewDocument(s);
    const hidden = await linkNewDocument(s);
    await CustomerDocument.update(
      { visibleInPortal: true, portalVersionId: visible.v1.id },
      { where: { id: visible.link.id } },
    );
    for (const f of [visible, hidden]) {
      await createCustomerDocumentRequestFile({
        requestId: s.request.id,
        documentId: f.document.id,
        versionId: f.v1.id,
      });
    }

    const res = await useCase.execute({ session: s.session });

    expect(res.items[0].files).toEqual([
      { documentId: visible.document.id, name: visible.document.name },
    ]);
  });
});
