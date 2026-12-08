import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createOrganizationDepartment } from '../../../../tests/factories/organizationDepartment.factory';
import { appendMemberToDepartment } from '../../../../tests/factories/organizationMemberDepartment.factory';
import { createDocumentFolder } from '../../../../tests/factories/documentFolder.factory';
import { createDocumentFolderDepartment } from '../../../../tests/factories/documentFolderDepartment.factory';
import { createDocument } from '../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../tests/factories/storageFile.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import {
  generateUniqueDepartmentName,
  generateUniqueOrgName,
} from '../../../../tests/helpers/organization';
import { FileAccessService } from './file-access.service';

describe('FileAccessService', () => {
  let module: TestingModule;
  let service: FileAccessService;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [FileAccessService],
    }).compile();
    service = module.get(FileAccessService);
  });

  afterAll(async () => {
    await module.close();
  });

  it('keeps a deleted ancestor folder restricted to another department in force', async () => {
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

    // Deleted folder restricted to B; the document inside it is still live
    // (e.g. a stale row or a partial restore).
    const folder = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        name: 'Dept B only',
        createdByUserId: userB.id,
        deletedAt: new Date(),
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
        createdByUserId: userB.id,
      },
    });
    const file = await createStorageFile({
      data: { organizationId: organization.id, uploadedBy: userB.id },
    });
    await createDocumentVersion({
      data: {
        documentId: document.id,
        storageFileId: file.id,
        uploadedByUserId: userB.id,
      },
    });

    await expect(service.ownerIfAllowed(file.id, userA.id)).resolves.toBeNull();
    await expect(service.ownerIfAllowed(file.id, userB.id)).resolves.toEqual(
      expect.objectContaining({ kind: 'document', documentId: document.id }),
    );
  });
});
