import { TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { createTestModuleBuilder } from '../../../../../../../../tests/utils/createTestModule';
import { setupRequest } from './requests-test-setup';
import { createCustomerDocumentRequest } from '../../../../../../../../tests/factories/customerDocumentRequest.factory';
import { ListDocumentRequestsUseCase } from './list-document-requests.useCase';

describe('ListDocumentRequestsUseCase', () => {
  let module: TestingModule;
  let list: ListDocumentRequestsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListDocumentRequestsUseCase],
    }).compile();
    list = module.get(ListDocumentRequestsUseCase);
  });
  afterAll(async () => {
    await module.close();
  });

  it('lists newest first with folder, files and visibility, scoped to the client', async () => {
    const s = await setupRequest('submitted');
    const newer = await createCustomerDocumentRequest({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      data: { title: 'Mais nova', createdAt: new Date(Date.now() + 60000) },
    });
    const t = await setupRequest('submitted');

    const res = await list.execute({
      organizationId: s.organization.id,
      customerId: s.customer.id,
    });
    expect(res.map((r) => r.id)).toEqual([newer.id, s.request.id]);
    expect(res[1]).toMatchObject({
      title: 'Contrato',
      status: 'submitted',
      targetFolder: { id: s.root.id, name: 'Cliente' },
      serviceFlow: null,
      files: [
        {
          documentId: s.file.document.id,
          name: s.file.document.name,
          versionId: s.file.v1.id,
          visibleInPortal: true,
        },
      ],
    });
    expect(res.some((r) => r.id === t.request.id)).toBe(false);
  });

  it('filters by status and 404s for a foreign client', async () => {
    const s = await setupRequest('submitted');
    const base = {
      organizationId: s.organization.id,
      customerId: s.customer.id,
    };
    expect(await list.execute({ ...base, status: 'pending' as any })).toEqual(
      [],
    );
    expect(
      await list.execute({ ...base, status: 'submitted' as any }),
    ).toHaveLength(1);
    const t = await setupRequest();
    await expect(
      list.execute({
        organizationId: s.organization.id,
        customerId: t.customer.id,
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
