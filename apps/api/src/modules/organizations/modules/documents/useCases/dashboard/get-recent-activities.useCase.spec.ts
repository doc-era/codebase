import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetRecentActivitiesUseCase } from './get-recent-activities.useCase';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createOrganizationDepartment } from '../../../../../../../tests/factories/organizationDepartment.factory';
import { appendMemberToDepartment } from '../../../../../../../tests/factories/organizationMemberDepartment.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentDepartment } from '../../../../../../../tests/factories/documentDepartment.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createDocumentDate } from '../../../../../../../tests/factories/documentDate.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { createDocumentFolderDepartment } from '../../../../../../../tests/factories/documentFolderDepartment.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';

describe('GetRecentActivitiesUseCase', () => {
  let module: TestingModule;
  let useCase: GetRecentActivitiesUseCase;

  let organizationId: string;
  let hrUserId: string;
  let outsiderUserId: string;
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GetRecentActivitiesUseCase],
    }).compile();
    useCase = module.get(GetRecentActivitiesUseCase);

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
    outsiderUserId = (
      await createUser({ data: { email: generateUniqueEmail('outsider') } })
    ).id;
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

    const base = { organizationId, createdByUserId: hrUser.id };
    // Created in this order, so createdAt increases
    const docOpen = await createDocument({ data: { ...base, name: 'Aberto' } });
    const docHr = await createDocument({ data: { ...base, name: 'RH' } });
    await createDocumentDepartment({
      data: { documentId: docHr.id, departmentId: hr.id },
    });
    const docFinance = await createDocument({ data: { ...base, name: 'Fin' } });
    await createDocumentDepartment({
      data: { documentId: docFinance.id, departmentId: finance.id },
    });
    // No departments of its own, but inside a Financeiro-only folder
    const financeFolder = await createDocumentFolder({
      data: { organizationId, createdByUserId: hrUser.id, name: 'Financeiro' },
    });
    await createDocumentFolderDepartment({
      data: { documentFolderId: financeFolder.id, departmentId: finance.id },
    });
    const docInFinanceFolder = await createDocument({
      data: { ...base, name: 'Na pasta Fin', folderId: financeFolder.id },
    });
    // In the trash
    await createDocument({
      data: { ...base, name: 'Lixeira', deletedAt: new Date() },
    });

    const file = await createStorageFile({
      data: { organizationId, uploadedBy: hrUser.id },
    });
    const versionOpen = await createDocumentVersion({
      data: {
        documentId: docOpen.id,
        storageFileId: file.id,
        uploadedByUserId: hrUser.id,
        versionNumber: 2,
      },
    });
    await createDocumentVersion({
      data: {
        documentId: docFinance.id,
        storageFileId: file.id,
        uploadedByUserId: hrUser.id,
      },
    });
    await createDocumentVersion({
      data: {
        documentId: docInFinanceFolder.id,
        storageFileId: file.id,
        uploadedByUserId: hrUser.id,
      },
    });

    const resolved = {
      resolved: true,
      resolvedAt: new Date(Date.now() + 60_000),
      resolvedByUserId: hrUser.id,
      createdByUserId: hrUser.id,
    };
    const dateHr = await createDocumentDate({
      data: { ...resolved, documentId: docHr.id, label: 'Vencimento' },
    });
    await createDocumentDate({
      data: { ...resolved, documentId: docFinance.id },
    });
    await createDocumentDate({
      data: { ...resolved, documentId: docInFinanceFolder.id },
    });
    // Not resolved: not an activity
    await createDocumentDate({
      data: { documentId: docOpen.id, createdByUserId: hrUser.id },
    });

    Object.assign(ids, {
      docOpen: `doc-${docOpen.id}`,
      docHr: `doc-${docHr.id}`,
      versionOpen: `version-${versionOpen.id}`,
      dateHr: `date-${dateHr.id}`,
    });
  });

  afterAll(async () => {
    await module.close();
  });

  it('merges the sources newest first, skipping documents the user cannot see (other department, restricted folder, trash)', async () => {
    const { activities } = await useCase.execute({
      organizationId,
      userId: hrUserId,
      limit: 10,
      days: 7,
    });

    expect(activities.map((a) => a.id)).toEqual([
      ids.dateHr,
      ids.versionOpen,
      ids.docHr,
      ids.docOpen,
    ]);
    expect(activities[0]).toMatchObject({
      type: 'date_resolved',
      documentName: 'RH',
      user: { id: hrUserId, firstName: 'Ana', lastName: 'RH' },
      metadata: { dateLabel: 'Vencimento' },
      timestamp: expect.any(String),
    });
    expect(activities[1]).toMatchObject({
      type: 'version_uploaded',
      documentName: 'Aberto',
      metadata: { versionNumber: 2 },
    });
  });

  it('returns at most `limit` activities', async () => {
    const { activities } = await useCase.execute({
      organizationId,
      userId: hrUserId,
      limit: 2,
      days: 7,
    });

    expect(activities.map((a) => a.id)).toEqual([ids.dateHr, ids.versionOpen]);
  });

  it('shows nothing to a user who is not a member', async () => {
    const { activities } = await useCase.execute({
      organizationId,
      userId: outsiderUserId,
      limit: 10,
      days: 7,
    });

    expect(activities).toEqual([]);
  });
});
