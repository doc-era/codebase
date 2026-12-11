import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createOrganizationDepartment } from '../../../../../../../tests/factories/organizationDepartment.factory';
import { appendMemberToDepartment } from '../../../../../../../tests/factories/organizationMemberDepartment.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { createDocumentFolderDepartment } from '../../../../../../../tests/factories/documentFolderDepartment.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import {
  generateUniqueDepartmentName,
  generateUniqueOrgName,
} from '../../../../../../../tests/helpers/organization';
import { ListTrashUseCase } from './list-trash.useCase';
import { TrashAccessService } from './trash-access.service';

describe('ListTrashUseCase (department-restricted deleted folders)', () => {
  let module: TestingModule;
  let listTrash: ListTrashUseCase;
  let trashAccess: TrashAccessService;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListTrashUseCase, TrashAccessService],
    }).compile();
    listTrash = module.get(ListTrashUseCase);
    trashAccess = module.get(TrashAccessService);
  });

  afterAll(async () => {
    await module.close();
  });

  /**
   * Member A is in department A. A folder restricted to department B holds a
   * document; the folder (and the document inside it) is moved to the trash.
   */
  const setup = async () => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    const [userA, userB] = await Promise.all([
      createUser({ data: { email: generateUniqueEmail('a') } }),
      createUser({ data: { email: generateUniqueEmail('b') } }),
    ]);
    const [memberA, memberB] = await Promise.all([
      createOrganizationMember({
        data: { organizationId: organization.id, userId: userA.id },
      }),
      createOrganizationMember({
        data: { organizationId: organization.id, userId: userB.id },
      }),
    ]);
    const [deptA, deptB] = await Promise.all([
      createOrganizationDepartment({
        data: { name: generateUniqueDepartmentName('A') },
        organizationId: organization.id,
      }),
      createOrganizationDepartment({
        data: { name: generateUniqueDepartmentName('B') },
        organizationId: organization.id,
      }),
    ]);
    await appendMemberToDepartment({
      memberId: memberA.id,
      departmentId: deptA.id,
    });
    await appendMemberToDepartment({
      memberId: memberB.id,
      departmentId: deptB.id,
    });

    const deletedAt = new Date();
    const folder = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        name: 'Dept B only',
        createdByUserId: userB.id,
        deletedAt,
        deletedByMemberId: memberB.id,
      },
    });
    await createDocumentFolderDepartment({
      data: { documentFolderId: folder.id, departmentId: deptB.id },
    });
    const document = await createDocument({
      data: {
        organizationId: organization.id,
        folderId: folder.id,
        name: 'Secret',
        createdByUserId: userB.id,
        deletedAt,
        deletedByMemberId: memberB.id,
      },
    });

    return { organization, userA, userB, folder, document };
  };

  it('hides a document inside a deleted folder restricted to another department', async () => {
    const { organization, userA, userB, folder, document } = await setup();

    const asA = await listTrash.execute({
      organizationId: organization.id,
      userId: userA.id,
    });
    expect(asA.items.map((i) => i.id)).not.toContain(document.id);
    expect(asA.items.map((i) => i.id)).not.toContain(folder.id);

    // Department B still sees both.
    const asB = await listTrash.execute({
      organizationId: organization.id,
      userId: userB.id,
    });
    expect(asB.items.map((i) => i.id)).toEqual(
      expect.arrayContaining([document.id, folder.id]),
    );
  });

  it('does not let the other department restore or delete the trashed items', async () => {
    const { organization, userA, userB, folder, document } = await setup();

    await expect(
      trashAccess.assertVisible({
        organizationId: organization.id,
        userId: userA.id,
        itemType: 'document',
        itemId: document.id,
      }),
    ).rejects.toMatchObject({ status: 404, code: 'errors.trash.itemNotFound' });
    await expect(
      trashAccess.assertVisible({
        organizationId: organization.id,
        userId: userA.id,
        itemType: 'folder',
        itemId: folder.id,
      }),
    ).rejects.toMatchObject({ status: 404, code: 'errors.trash.itemNotFound' });

    await expect(
      trashAccess.assertVisible({
        organizationId: organization.id,
        userId: userB.id,
        itemType: 'document',
        itemId: document.id,
      }),
    ).resolves.toBeUndefined();
  });
});
