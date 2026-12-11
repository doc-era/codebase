import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import {
  createDocumentWithFiles,
  createFolder,
  createOrgWithUser,
  createS3Spy,
  rows,
} from '../../../../../../../tests/helpers/documents';
import Document from '../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import { AuditService } from '../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../audit/services/security-alert.service';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';
import { PermanentDeleteUseCase } from './permanent-delete.useCase';
import { RestoreItemUseCase } from './restore-item.useCase';

describe('RestoreItemUseCase', () => {
  let module: TestingModule;
  let restore: RestoreItemUseCase;
  let purge: PermanentDeleteUseCase;
  const { s3 } = createS3Spy();

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        RestoreItemUseCase,
        PermanentDeleteUseCase,
        AuditService,
        SecurityAlertService,
        DeleteFileUseCase,
      ],
    })
      .overrideProvider('S3_CLIENT')
      .useValue(s3)
      .compile();
    restore = module.get(RestoreItemUseCase);
    purge = module.get(PermanentDeleteUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(() => {
    s3.send.mockReset();
    s3.send.mockResolvedValue({});
  });

  const trashVersion = (id: string) =>
    DocumentVersion.unscoped().update(
      { deletedAt: new Date() },
      { where: { id } },
    );

  describe('document', () => {
    it('brings back the document and all its versions, files untouched', async () => {
      const { organization, user, member } = await createOrgWithUser();
      const doc = await createDocumentWithFiles(organization.id, user.id, {
        versions: 2,
      });
      await Document.unscoped().update(
        { deletedAt: new Date(), deletedByMemberId: member.id },
        { where: { id: doc.document.id } },
      );
      await DocumentVersion.unscoped().update(
        { deletedAt: new Date(), deletedByUserId: user.id },
        { where: { documentId: doc.document.id } },
      );

      await restore.execute({
        itemId: doc.document.id,
        itemType: 'document',
        organizationId: organization.id,
      });

      const restored = await rows.document(doc.document.id);
      expect(restored!.deletedAt).toBeNull();
      expect(restored!.deletedByMemberId).toBeNull();
      for (const v of doc.versions) {
        const version = await rows.version(v.id);
        expect(version!.deletedAt).toBeNull();
        expect(version!.deletedByUserId).toBeNull();
      }
      for (const f of doc.files) expect(await rows.file(f.id)).not.toBeNull();
      expect(s3.send).not.toHaveBeenCalled();
    });

    it('stays in its folder when the folder is live', async () => {
      const { organization, user } = await createOrgWithUser();
      const folder = await createFolder(organization.id, user.id);
      const doc = await createDocumentWithFiles(organization.id, user.id, {
        folderId: folder.id,
        deletedAt: new Date(),
      });

      await restore.execute({
        itemId: doc.document.id,
        itemType: 'document',
        organizationId: organization.id,
      });

      expect((await rows.document(doc.document.id))!.folderId).toBe(folder.id);
    });

    it('moves to the root when its folder is still in the trash (otherwise it would be live but unreachable)', async () => {
      const { organization, user } = await createOrgWithUser();
      const folder = await createFolder(organization.id, user.id, {
        deletedAt: new Date(),
      });
      const doc = await createDocumentWithFiles(organization.id, user.id, {
        folderId: folder.id,
        deletedAt: new Date(),
      });

      await restore.execute({
        itemId: doc.document.id,
        itemType: 'document',
        organizationId: organization.id,
      });

      const restored = await rows.document(doc.document.id);
      expect(restored!.deletedAt).toBeNull();
      expect(restored!.folderId).toBeNull();
      // and it shows up among the live root documents
      expect(
        await Document.findOne({
          where: {
            id: doc.document.id,
            organizationId: organization.id,
            folderId: null,
          },
        }),
      ).not.toBeNull();
    });

    it('lands at the root when its folder was purged in the meantime', async () => {
      const { organization, user } = await createOrgWithUser();
      const folder = await createFolder(organization.id, user.id, {
        deletedAt: new Date(),
      });
      const doc = await createDocumentWithFiles(organization.id, user.id, {
        folderId: folder.id,
        deletedAt: new Date(),
      });
      // The document is restored first, then the (now empty) folder purged
      await restore.execute({
        itemId: doc.document.id,
        itemType: 'document',
        organizationId: organization.id,
      });
      await purge.execute({
        itemId: folder.id,
        itemType: 'folder',
        organizationId: organization.id,
      });

      const restored = await rows.document(doc.document.id);
      expect(restored).not.toBeNull();
      expect(restored!.deletedAt).toBeNull();
      expect(restored!.folderId).toBeNull();
      expect(await rows.file(doc.files[0].id)).not.toBeNull();
      expect(s3.send).not.toHaveBeenCalled();
    });

    it("404s for another organization's document and leaves it in their trash", async () => {
      const orgA = await createOrgWithUser();
      const orgB = await createOrgWithUser();
      const foreign = await createDocumentWithFiles(
        orgB.organization.id,
        orgB.user.id,
        { deletedAt: new Date() },
      );

      await expect(
        restore.execute({
          itemId: foreign.document.id,
          itemType: 'document',
          organizationId: orgA.organization.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.trash.documentNotFound',
      });

      expect(
        (await rows.document(foreign.document.id))!.deletedAt,
      ).not.toBeNull();
      expect(
        (await rows.version(foreign.versions[0].id))!.deletedAt,
      ).not.toBeNull();
    });

    it('404s for a document that is not in the trash', async () => {
      const { organization, user } = await createOrgWithUser();
      const live = await createDocumentWithFiles(organization.id, user.id);
      await expect(
        restore.execute({
          itemId: live.document.id,
          itemType: 'document',
          organizationId: organization.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.trash.documentNotFound',
      });
    });
  });

  describe('folder', () => {
    it('brings back the whole tree: subfolders, documents and versions', async () => {
      const { organization, user } = await createOrgWithUser();
      const deletedAt = new Date();
      const root = await createFolder(organization.id, user.id, { deletedAt });
      const child = await createFolder(organization.id, user.id, {
        deletedAt,
        parentFolderId: root.id,
      });
      const inRoot = await createDocumentWithFiles(organization.id, user.id, {
        deletedAt,
        folderId: root.id,
      });
      const inChild = await createDocumentWithFiles(organization.id, user.id, {
        deletedAt,
        folderId: child.id,
        versions: 2,
      });

      await restore.execute({
        itemId: root.id,
        itemType: 'folder',
        organizationId: organization.id,
      });

      expect((await rows.folder(root.id))!.deletedAt).toBeNull();
      const restoredChild = await rows.folder(child.id);
      expect(restoredChild!.deletedAt).toBeNull();
      expect(restoredChild!.parentFolderId).toBe(root.id);
      for (const d of [inRoot, inChild]) {
        expect((await rows.document(d.document.id))!.deletedAt).toBeNull();
        for (const v of d.versions)
          expect((await rows.version(v.id))!.deletedAt).toBeNull();
      }
      expect((await rows.document(inChild.document.id))!.folderId).toBe(
        child.id,
      );
    });

    it('a subfolder restored while its parent is still trashed moves to the root and survives the parent’s purge', async () => {
      const { organization, user } = await createOrgWithUser();
      const deletedAt = new Date();
      const parent = await createFolder(organization.id, user.id, {
        deletedAt,
      });
      const child = await createFolder(organization.id, user.id, {
        deletedAt,
        parentFolderId: parent.id,
      });
      const grandchild = await createFolder(organization.id, user.id, {
        deletedAt,
        parentFolderId: child.id,
      });
      const inChild = await createDocumentWithFiles(organization.id, user.id, {
        deletedAt,
        folderId: child.id,
      });

      await restore.execute({
        itemId: child.id,
        itemType: 'folder',
        organizationId: organization.id,
      });

      const restoredChild = await rows.folder(child.id);
      expect(restoredChild!.deletedAt).toBeNull();
      expect(restoredChild!.parentFolderId).toBeNull();

      // The parent is then purged: the restored subtree must not go with it
      await purge.execute({
        itemId: parent.id,
        itemType: 'folder',
        organizationId: organization.id,
      });

      expect(await rows.folder(parent.id)).toBeNull();
      expect(await rows.folder(child.id)).not.toBeNull();
      expect(await rows.folder(grandchild.id)).not.toBeNull();
      const doc = await rows.document(inChild.document.id);
      expect(doc!.deletedAt).toBeNull();
      expect(doc!.folderId).toBe(child.id);
      expect(s3.send).not.toHaveBeenCalled();
    });

    it('a root folder can be restored next to a live root folder with the same name', async () => {
      const { organization, user } = await createOrgWithUser();
      await createFolder(organization.id, user.id, { name: 'Contratos' });
      const trashed = await createFolder(organization.id, user.id, {
        name: 'Contratos',
        deletedAt: new Date(),
      });

      await restore.execute({
        itemId: trashed.id,
        itemType: 'folder',
        organizationId: organization.id,
      });

      expect(
        await DocumentFolder.count({
          where: {
            organizationId: organization.id,
            parentFolderId: null,
            name: 'Contratos',
          },
        }),
      ).toBe(2);
    });

    it("404s for another organization's folder and leaves their tree in the trash", async () => {
      const orgA = await createOrgWithUser();
      const orgB = await createOrgWithUser();
      const deletedAt = new Date();
      const folder = await createFolder(orgB.organization.id, orgB.user.id, {
        deletedAt,
      });
      const inside = await createDocumentWithFiles(
        orgB.organization.id,
        orgB.user.id,
        { deletedAt, folderId: folder.id },
      );

      await expect(
        restore.execute({
          itemId: folder.id,
          itemType: 'folder',
          organizationId: orgA.organization.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.trash.folderNotFound',
      });

      expect((await rows.folder(folder.id))!.deletedAt).not.toBeNull();
      expect(
        (await rows.document(inside.document.id))!.deletedAt,
      ).not.toBeNull();
    });
  });

  describe('version', () => {
    it('restores a trashed version of a live document', async () => {
      const { organization, user } = await createOrgWithUser();
      const doc = await createDocumentWithFiles(organization.id, user.id, {
        versions: 2,
      });
      await trashVersion(doc.versions[0].id);

      await restore.execute({
        itemId: doc.versions[0].id,
        itemType: 'version',
        organizationId: organization.id,
      });

      expect((await rows.version(doc.versions[0].id))!.deletedAt).toBeNull();
    });

    it('refuses a version whose document is in the trash (restore the document instead)', async () => {
      const { organization, user } = await createOrgWithUser();
      const doc = await createDocumentWithFiles(organization.id, user.id, {
        deletedAt: new Date(),
      });

      await expect(
        restore.execute({
          itemId: doc.versions[0].id,
          itemType: 'version',
          organizationId: organization.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.trash.versionOrDocumentDeleted',
      });
      expect(
        (await rows.version(doc.versions[0].id))!.deletedAt,
      ).not.toBeNull();
    });

    it("404s for another organization's version", async () => {
      const orgA = await createOrgWithUser();
      const orgB = await createOrgWithUser();
      const doc = await createDocumentWithFiles(
        orgB.organization.id,
        orgB.user.id,
        { versions: 2 },
      );
      await trashVersion(doc.versions[0].id);

      await expect(
        restore.execute({
          itemId: doc.versions[0].id,
          itemType: 'version',
          organizationId: orgA.organization.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.trash.versionOrDocumentDeleted',
      });
      expect(
        (await rows.version(doc.versions[0].id))!.deletedAt,
      ).not.toBeNull();
    });
  });
});
