import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { TrashAccessService } from './trash-access.service';
import { ListTrashUseCase } from './list-trash.useCase';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createOrganizationDepartment } from '../../../../../../../tests/factories/organizationDepartment.factory';
import { appendMemberToDepartment } from '../../../../../../../tests/factories/organizationMemberDepartment.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentDepartment } from '../../../../../../../tests/factories/documentDepartment.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { createDocumentFolderDepartment } from '../../../../../../../tests/factories/documentFolderDepartment.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';

describe('ListTrashUseCase', () => {
  let module: TestingModule;
  let useCase: ListTrashUseCase;

  // Visible to the HR member, newest deletion first
  let expectedIds: string[];
  let organizationId: string;
  let hrUserId: string;
  let outsiderUserId: string;

  const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [TrashAccessService, ListTrashUseCase],
    }).compile();
    useCase = module.get(ListTrashUseCase);

    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    organizationId = organization.id;
    const hrUser = await createUser({
      data: {
        email: generateUniqueEmail('hr'),
        firstName: 'Ana',
        lastName: 'RH',
      },
    });
    hrUserId = hrUser.id;
    const outsider = await createUser({
      data: { email: generateUniqueEmail('outsider') },
    });
    outsiderUserId = outsider.id;
    const member = await createOrganizationMember({
      data: { organizationId, userId: hrUser.id },
    });
    const hr = await createOrganizationDepartment({
      organizationId,
      data: { name: 'RH' },
    });
    const finance = await createOrganizationDepartment({
      organizationId,
      data: { name: 'Financeiro' },
    });
    await appendMemberToDepartment({
      memberId: member.id,
      departmentId: hr.id,
    });

    const deleted = (m: number) => ({
      deletedAt: minutesAgo(m),
      deletedByMemberId: member.id,
    });
    const base = { organizationId, createdByUserId: hrUser.id };

    // Folders
    const openFolder = await createDocumentFolder({
      data: { ...base, name: 'Aberta', ...deleted(3) },
    });
    // Active restricted folder: what was deleted inside it stays hidden
    const financeFolder = await createDocumentFolder({
      data: { ...base, name: 'Financeiro' },
    });
    await createDocumentFolderDepartment({
      data: { documentFolderId: financeFolder.id, departmentId: finance.id },
    });

    // Documents
    const docRoot = await createDocument({
      data: { ...base, name: 'Raiz', ...deleted(1) },
    });
    const docHr = await createDocument({
      data: { ...base, name: 'RH', ...deleted(5) },
    });
    await createDocumentDepartment({
      data: { documentId: docHr.id, departmentId: hr.id },
    });
    const docFinance = await createDocument({
      data: { ...base, name: 'Fin', ...deleted(2) },
    });
    await createDocumentDepartment({
      data: { documentId: docFinance.id, departmentId: finance.id },
    });
    const docInOpenFolder = await createDocument({
      data: {
        ...base,
        folderId: openFolder.id,
        name: 'Na aberta',
        ...deleted(7),
      },
    });
    // Unrestricted itself, but inside the finance folder
    await createDocument({
      data: {
        ...base,
        folderId: financeFolder.id,
        name: 'Na fin',
        ...deleted(6),
      },
    });

    // Deleted versions of active documents
    const file = await createStorageFile({
      data: { organizationId, uploadedBy: hrUser.id },
    });
    const activeDoc = await createDocument({
      data: { ...base, name: 'Ativo' },
    });
    const activeFinanceDoc = await createDocument({
      data: { ...base, name: 'Ativo fin' },
    });
    await createDocumentDepartment({
      data: { documentId: activeFinanceDoc.id, departmentId: finance.id },
    });
    const version = await createDocumentVersion({
      data: {
        documentId: activeDoc.id,
        storageFileId: file.id,
        uploadedByUserId: hrUser.id,
        versionNumber: 2,
        deletedAt: minutesAgo(8),
        deletedByUserId: hrUser.id,
      },
    });
    await createDocumentVersion({
      data: {
        documentId: activeFinanceDoc.id,
        storageFileId: file.id,
        uploadedByUserId: hrUser.id,
        deletedAt: minutesAgo(9),
        deletedByUserId: hrUser.id,
      },
    });

    expectedIds = [
      docRoot.id, // 1
      openFolder.id, // 3
      docHr.id, // 5
      docInOpenFolder.id, // 7
      version.id, // 8
    ];
  });

  afterAll(async () => {
    await module.close();
  });

  it('lists only the items the member could see, newest first', async () => {
    const result = await useCase.execute({
      organizationId,
      userId: hrUserId,
    });

    expect(result.items.map((i) => i.id)).toEqual(expectedIds);
    expect(result).toMatchObject({ total: 5, page: 1, totalPages: 1 });
    expect(result.items[0]).toMatchObject({
      name: 'Raiz',
      type: 'document',
      deletedBy: { name: 'Ana RH' },
      path: '',
    });
    expect(result.items[4]).toMatchObject({
      type: 'version',
      name: 'Versão 2',
      documentName: 'Ativo',
      versionNumber: 2,
    });
  });

  it('pages through the merged list', async () => {
    const pages = await Promise.all(
      [1, 2, 3].map((page) =>
        useCase.execute({ organizationId, userId: hrUserId, page, limit: 2 }),
      ),
    );

    expect(pages.flatMap((p) => p.items.map((i) => i.id))).toEqual(expectedIds);
    expect(pages.map((p) => p.items.length)).toEqual([2, 2, 1]);
    for (const p of pages) {
      expect(p).toMatchObject({ total: 5, totalPages: 3 });
    }
  });

  it('filters by type', async () => {
    const result = await useCase.execute({
      organizationId,
      userId: hrUserId,
      type: 'document',
    });

    expect(result.items.map((i) => i.type)).toEqual([
      'document',
      'document',
      'document',
    ]);
    expect(result.total).toBe(3);
  });

  it('shows nothing to someone outside the organization', async () => {
    const result = await useCase.execute({
      organizationId,
      userId: outsiderUserId,
    });

    expect(result).toEqual({ items: [], total: 0, page: 1, totalPages: 0 });
  });
});
