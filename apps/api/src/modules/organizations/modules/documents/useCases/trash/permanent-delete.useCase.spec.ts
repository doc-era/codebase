import { TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createSignatureRequest } from '../../../../../../../tests/factories/signature-request.factory';
import {
  createDocumentWithFiles,
  createFolder,
  createOrgWithUser,
  createS3Spy,
  rows,
} from '../../../../../../../tests/helpers/documents';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import AuditLog from '../../../../../../database/models/audit-log.model';
import { SignatureRequestStatus } from '../../../../../../database/models/signature-request.model';
import { AuditAction } from '../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../database/enums/audit-resource-type.enum';
import { AuditService } from '../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../audit/services/security-alert.service';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';
import { PermanentDeleteUseCase } from './permanent-delete.useCase';

describe('PermanentDeleteUseCase', () => {
  let module: TestingModule;
  let useCase: PermanentDeleteUseCase;
  let sequelize: Sequelize;
  const { s3, deletedKeys } = createS3Spy();

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        PermanentDeleteUseCase,
        DeleteFileUseCase,
        AuditService,
        SecurityAlertService,
      ],
    })
      .overrideProvider('S3_CLIENT')
      .useValue(s3)
      .compile();
    useCase = module.get(PermanentDeleteUseCase);
    sequelize = module.get(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(() => {
    s3.send.mockReset();
    s3.send.mockResolvedValue({});
  });

  const trashedAt = () => new Date();

  describe('document', () => {
    it('removes the document, every version and storage record, and asks S3 to delete exactly its keys', async () => {
      const { organization, user } = await createOrgWithUser();
      const target = await createDocumentWithFiles(organization.id, user.id, {
        deletedAt: trashedAt(),
        versions: 3,
      });
      // A sibling in the same trash must survive
      const sibling = await createDocumentWithFiles(organization.id, user.id, {
        deletedAt: trashedAt(),
      });

      await useCase.execute({
        itemId: target.document.id,
        itemType: 'document',
        organizationId: organization.id,
      });

      expect(await rows.document(target.document.id)).toBeNull();
      for (const v of target.versions)
        expect(await rows.version(v.id)).toBeNull();
      for (const f of target.files) expect(await rows.file(f.id)).toBeNull();
      expect(deletedKeys().sort()).toEqual(
        target.files.map((f) => f.key).sort(),
      );

      expect(await rows.document(sibling.document.id)).not.toBeNull();
      expect(await rows.file(sibling.files[0].id)).not.toBeNull();
    });

    it('also removes versions that were trashed on their own before the document', async () => {
      const { organization, user } = await createOrgWithUser();
      const target = await createDocumentWithFiles(organization.id, user.id, {
        deletedAt: trashedAt(),
        versions: 2,
      });
      await DocumentVersion.unscoped().update(
        { deletedAt: new Date(Date.now() - 86_400_000) },
        { where: { id: target.versions[0].id } },
      );

      await useCase.execute({
        itemId: target.document.id,
        itemType: 'document',
        organizationId: organization.id,
      });

      expect(await rows.version(target.versions[0].id)).toBeNull();
      expect(deletedKeys()).toHaveLength(2);
    });

    it('sends S3 deletes only once the transaction commits', async () => {
      const { organization, user } = await createOrgWithUser();
      const target = await createDocumentWithFiles(organization.id, user.id, {
        deletedAt: trashedAt(),
      });

      await sequelize.transaction(async (transaction) => {
        await useCase.execute(
          {
            itemId: target.document.id,
            itemType: 'document',
            organizationId: organization.id,
          },
          transaction,
        );
        expect(s3.send).not.toHaveBeenCalled();
      });

      expect(deletedKeys()).toEqual([target.files[0].key]);
    });

    it('sends no S3 delete and keeps every row when the surrounding transaction rolls back', async () => {
      const { organization, user } = await createOrgWithUser();
      const target = await createDocumentWithFiles(organization.id, user.id, {
        deletedAt: trashedAt(),
      });

      await expect(
        sequelize.transaction(async (transaction) => {
          await useCase.execute(
            {
              itemId: target.document.id,
              itemType: 'document',
              organizationId: organization.id,
            },
            transaction,
          );
          throw new Error('later step failed');
        }),
      ).rejects.toThrow('later step failed');

      expect(s3.send).not.toHaveBeenCalled();
      expect(await rows.document(target.document.id)).not.toBeNull();
      expect(await rows.file(target.files[0].id)).not.toBeNull();
    });

    it('an S3 failure after commit does not undo or fail the purge (object is just orphaned)', async () => {
      const { organization, user } = await createOrgWithUser();
      const target = await createDocumentWithFiles(organization.id, user.id, {
        deletedAt: trashedAt(),
      });
      s3.send.mockRejectedValue(new Error('S3 unavailable'));

      await expect(
        useCase.execute({
          itemId: target.document.id,
          itemType: 'document',
          organizationId: organization.id,
        }),
      ).resolves.toEqual({ retained: [] });

      expect(await rows.document(target.document.id)).toBeNull();
      expect(s3.send).toHaveBeenCalledTimes(1);
    });

    it("404s for another organization's trashed document and leaves it intact", async () => {
      const orgA = await createOrgWithUser();
      const orgB = await createOrgWithUser();
      const foreign = await createDocumentWithFiles(
        orgB.organization.id,
        orgB.user.id,
        { deletedAt: trashedAt() },
      );

      await expect(
        useCase.execute({
          itemId: foreign.document.id,
          itemType: 'document',
          organizationId: orgA.organization.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.trash.documentNotFound',
      });

      expect(await rows.document(foreign.document.id)).not.toBeNull();
      expect(await rows.version(foreign.versions[0].id)).not.toBeNull();
      expect(await rows.file(foreign.files[0].id)).not.toBeNull();
      expect(s3.send).not.toHaveBeenCalled();
    });

    it('404s for a document that is not in the trash', async () => {
      const { organization, user } = await createOrgWithUser();
      const live = await createDocumentWithFiles(organization.id, user.id);

      await expect(
        useCase.execute({
          itemId: live.document.id,
          itemType: 'document',
          organizationId: organization.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.trash.documentNotFound',
      });

      expect(await rows.document(live.document.id)).not.toBeNull();
      expect(s3.send).not.toHaveBeenCalled();
    });

    describe('sent for signature (kept as evidence)', () => {
      const sendForSignature = (
        organizationId: string,
        userId: string,
        documentId: string,
        documentVersionId: string,
        status = SignatureRequestStatus.PENDING,
      ) =>
        createSignatureRequest({
          data: {
            organizationId,
            documentId,
            documentVersionId,
            requestedByUserId: userId,
            status,
          },
        });

      it('is purged but kept: rows and files stay, no S3 call, and it leaves the trash', async () => {
        const { organization, user } = await createOrgWithUser();
        const target = await createDocumentWithFiles(organization.id, user.id, {
          deletedAt: trashedAt(),
          versions: 2,
        });
        const completed = await sendForSignature(
          organization.id,
          user.id,
          target.document.id,
          target.versions[0].id,
          SignatureRequestStatus.COMPLETED,
        );
        const pending = await sendForSignature(
          organization.id,
          user.id,
          target.document.id,
          target.versions[1].id,
        );

        const result = await useCase.execute({
          itemId: target.document.id,
          itemType: 'document',
          organizationId: organization.id,
          userId: user.id,
        });

        expect(result.retained).toEqual([
          {
            itemType: 'document',
            id: target.document.id,
            name: target.document.name,
          },
        ]);
        const doc = await rows.document(target.document.id);
        expect(doc!.purgedAt).toBeInstanceOf(Date);
        expect(doc!.purgedByUserId).toBe(user.id);
        expect(doc!.deletedAt).not.toBeNull();
        for (const v of target.versions) {
          const version = await rows.version(v.id);
          expect(version!.purgedAt).toEqual(doc!.purgedAt);
          expect(version!.deletedAt).not.toBeNull();
        }
        for (const f of target.files)
          expect(await rows.file(f.id)).not.toBeNull();
        expect(s3.send).not.toHaveBeenCalled();

        // Out of the trash (and of everything else)
        expect(
          await Document.scope('onlyDeleted').findByPk(target.document.id),
        ).toBeNull();
        expect(
          await Document.scope('withDeleted').findByPk(target.document.id),
        ).toBeNull();
        expect(
          await DocumentVersion.scope('onlyDeleted').findAll({
            where: { documentId: target.document.id },
          }),
        ).toEqual([]);
        await expect(
          useCase.execute({
            itemId: target.document.id,
            itemType: 'document',
            organizationId: organization.id,
          }),
        ).rejects.toMatchObject({
          status: 404,
          code: 'errors.trash.documentNotFound',
        });

        // Pending requests can no longer be signed; signed ones are untouched
        await pending.reload();
        expect(pending.status).toBe(SignatureRequestStatus.CANCELLED);
        expect(pending.cancelledByUserId).toBe(user.id);
        expect(pending.cancellationReason).toBe(
          'Documento apagado de vez da lixeira',
        );
        await completed.reload();
        expect(completed.status).toBe(SignatureRequestStatus.COMPLETED);

        const audit = await AuditLog.findAll({
          where: { resourceId: target.document.id },
        });
        expect(audit).toHaveLength(1);
        expect(audit[0]).toMatchObject({
          organizationId: organization.id,
          userId: user.id,
          action: AuditAction.PERMANENT_DELETE,
          resourceType: AuditResourceType.DOCUMENT,
        });
        expect(audit[0].metadata.details).toMatchObject({
          retained: true,
          cancelledSignatureRequests: 1,
          name: target.document.name,
        });
      });

      it('rolls back the purge marks and the audit entry with the surrounding transaction', async () => {
        const { organization, user } = await createOrgWithUser();
        const target = await createDocumentWithFiles(organization.id, user.id, {
          deletedAt: trashedAt(),
        });
        const pending = await sendForSignature(
          organization.id,
          user.id,
          target.document.id,
          target.versions[0].id,
        );

        await expect(
          sequelize.transaction(async (transaction) => {
            await useCase.execute(
              {
                itemId: target.document.id,
                itemType: 'document',
                organizationId: organization.id,
              },
              transaction,
            );
            throw new Error('later step failed');
          }),
        ).rejects.toThrow('later step failed');

        expect((await rows.document(target.document.id))!.purgedAt).toBeNull();
        expect(
          (await rows.version(target.versions[0].id))!.purgedAt,
        ).toBeNull();
        await pending.reload();
        expect(pending.status).toBe(SignatureRequestStatus.PENDING);
        expect(
          await AuditLog.count({ where: { resourceId: target.document.id } }),
        ).toBe(0);
      });

      it('the automatic cleanup (no user) is recorded as a system action', async () => {
        const { organization, user } = await createOrgWithUser();
        const target = await createDocumentWithFiles(organization.id, user.id, {
          deletedAt: trashedAt(),
        });
        await sendForSignature(
          organization.id,
          user.id,
          target.document.id,
          target.versions[0].id,
          SignatureRequestStatus.COMPLETED,
        );

        await useCase.execute({
          itemId: target.document.id,
          itemType: 'document',
          organizationId: organization.id,
        });

        expect((await rows.document(target.document.id))!.purgedByUserId).toBe(
          null,
        );
        const [entry] = await AuditLog.findAll({
          where: { resourceId: target.document.id },
        });
        expect(entry.userId).toBeNull();
        expect(entry.isSystemAction).toBe(true);
        expect(entry.metadata.actor).toEqual({
          type: 'system',
          name: 'system:trashCleanup',
        });
      });
    });
  });

  describe('folder', () => {
    /** root > child > grandchild, one trashed document in each level. */
    const createTrashedTree = async (
      organizationId: string,
      userId: string,
    ) => {
      const deletedAt = trashedAt();
      const root = await createFolder(organizationId, userId, { deletedAt });
      const child = await createFolder(organizationId, userId, {
        deletedAt,
        parentFolderId: root.id,
      });
      const grandchild = await createFolder(organizationId, userId, {
        deletedAt,
        parentFolderId: child.id,
      });
      const docs = await Promise.all(
        [root, child, grandchild].map((folder) =>
          createDocumentWithFiles(organizationId, userId, {
            deletedAt,
            folderId: folder.id,
            versions: 2,
          }),
        ),
      );
      return { root, child, grandchild, docs };
    };

    it('removes the whole tree: folders, documents, versions, files and exactly their S3 keys', async () => {
      const { organization, user } = await createOrgWithUser();
      const tree = await createTrashedTree(organization.id, user.id);
      const unrelated = await createDocumentWithFiles(
        organization.id,
        user.id,
        {
          deletedAt: trashedAt(),
        },
      );

      await useCase.execute({
        itemId: tree.root.id,
        itemType: 'folder',
        organizationId: organization.id,
      });

      for (const f of [tree.root, tree.child, tree.grandchild])
        expect(await rows.folder(f.id)).toBeNull();
      for (const d of tree.docs) {
        expect(await rows.document(d.document.id)).toBeNull();
        for (const v of d.versions) expect(await rows.version(v.id)).toBeNull();
        for (const f of d.files) expect(await rows.file(f.id)).toBeNull();
      }
      expect(deletedKeys().sort()).toEqual(
        tree.docs.flatMap((d) => d.files.map((f) => f.key)).sort(),
      );
      expect(await rows.document(unrelated.document.id)).not.toBeNull();
    });

    it('purging a subfolder keeps its parent and the parent’s documents', async () => {
      const { organization, user } = await createOrgWithUser();
      const tree = await createTrashedTree(organization.id, user.id);

      await useCase.execute({
        itemId: tree.child.id,
        itemType: 'folder',
        organizationId: organization.id,
      });

      expect(await rows.folder(tree.root.id)).not.toBeNull();
      expect(await rows.document(tree.docs[0].document.id)).not.toBeNull();
      expect(await rows.folder(tree.child.id)).toBeNull();
      expect(await rows.folder(tree.grandchild.id)).toBeNull();
      expect(deletedKeys()).not.toContain(tree.docs[0].files[0].key);
    });

    it('a live document left inside a trashed folder survives the purge (moved to the root)', async () => {
      const { organization, user } = await createOrgWithUser();
      const folder = await createFolder(organization.id, user.id, {
        deletedAt: trashedAt(),
      });
      const live = await createDocumentWithFiles(organization.id, user.id, {
        folderId: folder.id,
      });

      await useCase.execute({
        itemId: folder.id,
        itemType: 'folder',
        organizationId: organization.id,
      });

      const survivor = await rows.document(live.document.id);
      expect(survivor).not.toBeNull();
      expect(survivor!.deletedAt).toBeNull();
      expect(survivor!.folderId).toBeNull();
      expect(await rows.file(live.files[0].id)).not.toBeNull();
      expect(s3.send).not.toHaveBeenCalled();
    });

    it("never touches another organization's folder tree", async () => {
      const orgA = await createOrgWithUser();
      const orgB = await createOrgWithUser();
      const foreign = await createTrashedTree(
        orgB.organization.id,
        orgB.user.id,
      );

      await useCase
        .execute({
          itemId: foreign.root.id,
          itemType: 'folder',
          organizationId: orgA.organization.id,
        })
        .catch(() => undefined);

      for (const f of [foreign.root, foreign.child, foreign.grandchild])
        expect(await rows.folder(f.id)).not.toBeNull();
      for (const d of foreign.docs) {
        expect(await rows.document(d.document.id)).not.toBeNull();
        expect(await rows.file(d.files[0].id)).not.toBeNull();
      }
      expect(s3.send).not.toHaveBeenCalled();
    });

    it('does not hard-delete a folder that is not in the trash (nor its live subfolders)', async () => {
      const { organization, user } = await createOrgWithUser();
      const live = await createFolder(organization.id, user.id);
      const liveChild = await createFolder(organization.id, user.id, {
        parentFolderId: live.id,
      });

      await useCase
        .execute({
          itemId: live.id,
          itemType: 'folder',
          organizationId: organization.id,
        })
        .catch(() => undefined);

      expect(await rows.folder(live.id)).not.toBeNull();
      expect(await rows.folder(liveChild.id)).not.toBeNull();
    });

    it('keeps a document sent for signature: it is detached and purged, the folders and the other documents go', async () => {
      const { organization, user } = await createOrgWithUser();
      const tree = await createTrashedTree(organization.id, user.id);
      const [plainRoot, plainChild, signed] = tree.docs;
      await createSignatureRequest({
        data: {
          organizationId: organization.id,
          documentId: signed.document.id,
          documentVersionId: signed.versions[0].id,
          requestedByUserId: user.id,
          status: SignatureRequestStatus.COMPLETED,
        },
      });

      const result = await useCase.execute({
        itemId: tree.root.id,
        itemType: 'folder',
        organizationId: organization.id,
        userId: user.id,
      });

      expect(result.retained.map((r) => r.id)).toEqual([signed.document.id]);
      for (const f of [tree.root, tree.child, tree.grandchild])
        expect(await rows.folder(f.id)).toBeNull();
      for (const d of [plainRoot, plainChild]) {
        expect(await rows.document(d.document.id)).toBeNull();
        for (const f of d.files) expect(await rows.file(f.id)).toBeNull();
      }
      const kept = await rows.document(signed.document.id);
      expect(kept!.purgedAt).not.toBeNull();
      expect(kept!.folderId).toBeNull();
      for (const v of signed.versions)
        expect((await rows.version(v.id))!.purgedAt).not.toBeNull();
      for (const f of signed.files)
        expect(await rows.file(f.id)).not.toBeNull();
      expect(deletedKeys().sort()).toEqual(
        [plainRoot, plainChild]
          .flatMap((d) => d.files.map((f) => f.key))
          .sort(),
      );
      const [entry] = await AuditLog.findAll({
        where: { resourceId: signed.document.id },
      });
      expect(entry.metadata.details).toMatchObject({
        retained: true,
        detachedFromFolderId: tree.grandchild.id,
      });
    });

    it('detaches a document purged earlier on its own when its folder is purged', async () => {
      const { organization, user } = await createOrgWithUser();
      const folder = await createFolder(organization.id, user.id, {
        deletedAt: trashedAt(),
      });
      const signed = await createDocumentWithFiles(organization.id, user.id, {
        deletedAt: trashedAt(),
        folderId: folder.id,
      });
      await createSignatureRequest({
        data: {
          organizationId: organization.id,
          documentId: signed.document.id,
          documentVersionId: signed.versions[0].id,
          requestedByUserId: user.id,
        },
      });
      await useCase.execute({
        itemId: signed.document.id,
        itemType: 'document',
        organizationId: organization.id,
      });
      expect((await rows.document(signed.document.id))!.folderId).toBe(
        folder.id,
      );

      await useCase.execute({
        itemId: folder.id,
        itemType: 'folder',
        organizationId: organization.id,
      });

      expect(await rows.folder(folder.id)).toBeNull();
      const kept = await rows.document(signed.document.id);
      expect(kept!.folderId).toBeNull();
      expect(kept!.purgedAt).not.toBeNull();
      expect(s3.send).not.toHaveBeenCalled();
    });
  });

  describe('version', () => {
    it('removes only that version and its file; the live document and its other versions stay', async () => {
      const { organization, user } = await createOrgWithUser();
      const doc = await createDocumentWithFiles(organization.id, user.id, {
        versions: 2,
      });
      const [old, current] = doc.versions;
      await DocumentVersion.unscoped().update(
        { deletedAt: trashedAt() },
        { where: { id: old.id } },
      );

      await useCase.execute({
        itemId: old.id,
        itemType: 'version',
        organizationId: organization.id,
      });

      expect(await rows.version(old.id)).toBeNull();
      expect(await rows.file(doc.files[0].id)).toBeNull();
      expect(await rows.version(current.id)).not.toBeNull();
      expect(await rows.document(doc.document.id)).not.toBeNull();
      expect(deletedKeys()).toEqual([doc.files[0].key]);
    });

    it("404s for another organization's trashed version and leaves it intact", async () => {
      const orgA = await createOrgWithUser();
      const orgB = await createOrgWithUser();
      const doc = await createDocumentWithFiles(
        orgB.organization.id,
        orgB.user.id,
        { versions: 2 },
      );
      await DocumentVersion.unscoped().update(
        { deletedAt: trashedAt() },
        { where: { id: doc.versions[0].id } },
      );

      await expect(
        useCase.execute({
          itemId: doc.versions[0].id,
          itemType: 'version',
          organizationId: orgA.organization.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.trash.versionNotFound',
      });

      expect(await rows.version(doc.versions[0].id)).not.toBeNull();
      expect(await rows.file(doc.files[0].id)).not.toBeNull();
      expect(s3.send).not.toHaveBeenCalled();
    });

    it('keeps an old version sent for signature: purged, file kept, the document stays live', async () => {
      const { organization, user } = await createOrgWithUser();
      const doc = await createDocumentWithFiles(organization.id, user.id, {
        versions: 2,
      });
      const [old, current] = doc.versions;
      await DocumentVersion.unscoped().update(
        { deletedAt: trashedAt() },
        { where: { id: old.id } },
      );
      const pending = await createSignatureRequest({
        data: {
          organizationId: organization.id,
          documentId: doc.document.id,
          documentVersionId: old.id,
          requestedByUserId: user.id,
        },
      });

      const result = await useCase.execute({
        itemId: old.id,
        itemType: 'version',
        organizationId: organization.id,
        userId: user.id,
      });

      expect(result.retained).toEqual([
        {
          itemType: 'version',
          id: old.id,
          name: `Versão 1 de ${doc.document.name}`,
        },
      ]);
      expect((await rows.version(old.id))!.purgedAt).not.toBeNull();
      expect(await rows.file(doc.files[0].id)).not.toBeNull();
      expect(s3.send).not.toHaveBeenCalled();
      expect(
        await DocumentVersion.scope('onlyDeleted').findByPk(old.id),
      ).toBeNull();
      expect((await rows.version(current.id))!.purgedAt).toBeNull();
      expect((await rows.document(doc.document.id))!.deletedAt).toBeNull();
      await pending.reload();
      expect(pending.status).toBe(SignatureRequestStatus.CANCELLED);
      expect(
        await AuditLog.count({
          where: {
            resourceId: old.id,
            resourceType: AuditResourceType.DOCUMENT_VERSION,
          },
        }),
      ).toBe(1);
      const entry = await AuditLog.findOne({
        where: {
          resourceId: old.id,
          resourceType: AuditResourceType.DOCUMENT_VERSION,
        },
      });
      expect(entry!.metadata.reason).toBe('system:retainedForSignature');
      expect(entry!.metadata.details).toMatchObject({
        name: doc.document.name,
        versionNumber: 1,
      });
    });

    it('still hard-deletes a version without requests when another version of the document has one', async () => {
      const { organization, user } = await createOrgWithUser();
      const doc = await createDocumentWithFiles(organization.id, user.id, {
        versions: 2,
      });
      const [old, current] = doc.versions;
      await createSignatureRequest({
        data: {
          organizationId: organization.id,
          documentId: doc.document.id,
          documentVersionId: current.id,
          requestedByUserId: user.id,
        },
      });
      await DocumentVersion.unscoped().update(
        { deletedAt: trashedAt() },
        { where: { id: old.id } },
      );

      const result = await useCase.execute({
        itemId: old.id,
        itemType: 'version',
        organizationId: organization.id,
      });

      expect(result.retained).toEqual([]);
      expect(await rows.version(old.id)).toBeNull();
      expect(await rows.file(doc.files[0].id)).toBeNull();
      expect(deletedKeys()).toEqual([doc.files[0].key]);
    });

    it('404s for a version that is not in the trash', async () => {
      const { organization, user } = await createOrgWithUser();
      const doc = await createDocumentWithFiles(organization.id, user.id);

      await expect(
        useCase.execute({
          itemId: doc.versions[0].id,
          itemType: 'version',
          organizationId: organization.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.trash.versionNotFound',
      });
      expect(await rows.version(doc.versions[0].id)).not.toBeNull();
    });
  });
});
