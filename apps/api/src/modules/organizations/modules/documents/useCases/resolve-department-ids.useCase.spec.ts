import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { createDocumentDepartment } from '../../../../../../tests/factories/documentDepartment.factory';
import { createDocumentFolderDepartment } from '../../../../../../tests/factories/documentFolderDepartment.factory';
import {
  createDepartment,
  createDocumentWithFiles,
  createFolder,
  createOrgWithUser,
  rows,
} from '../../../../../../tests/helpers/documents';
import DocumentFolder from '../../../../../database/models/document-folder.model';
import { ResolveDepartmentIdsUseCase } from './resolve-department-ids.useCase';

describe('ResolveDepartmentIdsUseCase', () => {
  let module: TestingModule;
  let useCase: ResolveDepartmentIdsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ResolveDepartmentIdsUseCase],
    }).compile();
    useCase = module.get(ResolveDepartmentIdsUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  const setup = async () => {
    const { organization, user } = await createOrgWithUser();
    const [a, b, c] = await Promise.all([
      createDepartment(organization.id, 'A'),
      createDepartment(organization.id, 'B'),
      createDepartment(organization.id, 'C'),
    ]);
    return { organization, user, a, b, c };
  };

  /** Folder with direct departments, resolved like the listeners do. */
  const folderWith = async (
    organizationId: string,
    userId: string,
    departmentIds: string[],
    parentFolderId: string | null = null,
  ) => {
    const folder = await createFolder(organizationId, userId, {
      parentFolderId,
    });
    for (const departmentId of departmentIds)
      await createDocumentFolderDepartment({
        data: { documentFolderId: folder.id, departmentId },
      });
    await useCase.resolveForFolder({ folderId: folder.id });
    return folder;
  };

  describe('resolveForFolder', () => {
    it('a root folder resolves to its own departments (empty = visible to everyone)', async () => {
      const { organization, user, a } = await setup();
      const open = await folderWith(organization.id, user.id, []);
      const restricted = await folderWith(organization.id, user.id, [a.id]);

      expect((await rows.folder(open.id))!.resolvedDepartmentIds).toEqual([]);
      expect((await rows.folder(restricted.id))!.resolvedDepartmentIds).toEqual(
        [a.id],
      );
    });

    it('a subfolder inherits its parent’s resolved departments, without duplicates', async () => {
      const { organization, user, a, b, c } = await setup();
      const parent = await folderWith(organization.id, user.id, [a.id, b.id]);
      const child = await folderWith(
        organization.id,
        user.id,
        [b.id, c.id],
        parent.id,
      );
      const grandchild = await folderWith(
        organization.id,
        user.id,
        [],
        child.id,
      );

      expect(
        [...(await rows.folder(child.id))!.resolvedDepartmentIds].sort(),
      ).toEqual([a.id, b.id, c.id].sort());
      expect(
        [...(await rows.folder(grandchild.id))!.resolvedDepartmentIds].sort(),
      ).toEqual([a.id, b.id, c.id].sort());
    });

    it('a subfolder of a trashed parent only keeps its own departments', async () => {
      const { organization, user, a, b } = await setup();
      const parent = await folderWith(organization.id, user.id, [a.id]);
      await DocumentFolder.unscoped().update(
        { deletedAt: new Date() },
        { where: { id: parent.id } },
      );
      const child = await folderWith(
        organization.id,
        user.id,
        [b.id],
        parent.id,
      );

      expect((await rows.folder(child.id))!.resolvedDepartmentIds).toEqual([
        b.id,
      ]);
    });

    it('throws for an unknown folder', async () => {
      await expect(
        useCase.resolveForFolder({ folderId: randomUUID() }),
      ).rejects.toThrow(/not found/);
    });
  });

  describe('resolveForDocument', () => {
    it('a root document resolves to its own departments', async () => {
      const { organization, user, a } = await setup();
      const { document } = await createDocumentWithFiles(
        organization.id,
        user.id,
      );
      await createDocumentDepartment({
        data: { documentId: document.id, departmentId: a.id },
      });

      expect(
        await useCase.resolveForDocument({ documentId: document.id }),
      ).toEqual([a.id]);
      expect((await rows.document(document.id))!.resolvedDepartmentIds).toEqual(
        [a.id],
      );
    });

    it('a document in a folder gets the union of both, deduplicated', async () => {
      const { organization, user, a, b } = await setup();
      const folder = await folderWith(organization.id, user.id, [a.id, b.id]);
      const { document } = await createDocumentWithFiles(
        organization.id,
        user.id,
        { folderId: folder.id },
      );
      await createDocumentDepartment({
        data: { documentId: document.id, departmentId: a.id },
      });

      const resolved = await useCase.resolveForDocument({
        documentId: document.id,
      });
      expect([...resolved].sort()).toEqual([a.id, b.id].sort());
      expect(resolved).toHaveLength(2);
    });

    it('an unrestricted document in an unrestricted folder stays visible to everyone', async () => {
      const { organization, user } = await setup();
      const folder = await folderWith(organization.id, user.id, []);
      const { document } = await createDocumentWithFiles(
        organization.id,
        user.id,
        { folderId: folder.id },
      );

      expect(
        await useCase.resolveForDocument({ documentId: document.id }),
      ).toEqual([]);
    });

    it('throws for an unknown or trashed document (nothing is written)', async () => {
      const { organization, user } = await setup();
      const trashed = await createDocumentWithFiles(organization.id, user.id, {
        deletedAt: new Date(),
      });

      await expect(
        useCase.resolveForDocument({ documentId: randomUUID() }),
      ).rejects.toThrow(/not found/);
      await expect(
        useCase.resolveForDocument({ documentId: trashed.document.id }),
      ).rejects.toThrow(/not found/);
    });

    it('execute() is not a valid entry point', async () => {
      await expect(useCase.execute({})).rejects.toThrow(
        /resolveForDocument or resolveForFolder/,
      );
    });
  });
});
