import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import {
  createOrgWithUser,
  createS3Spy,
  rows,
} from '../../../../../../../tests/helpers/documents';
import { UploadFileUseCase } from '../../../../../storage/useCases/uploadFile.useCase';
import { StorageQuotaService } from '../../../../../storage/services/storage-quota.service';
import { SaveFileRecordUseCase } from '../../../../../storage/useCases/saveFileRecord.useCase';
import { AuditService } from '../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../audit/services/security-alert.service';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';
import { CheckProductActiveUseCase } from '../../../products/useCases/check-product-active.useCase';
import { DocumentVersionCreatedPublisher } from '../../events/documentVersionCreated.publisher';
import { DocumentCreatedPublisher } from '../../events/documentCreated.publisher';
import { RecalculateDocumentDepartmentsPublisher } from '../../events/recalculate-document-departments.publisher';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';
import { CreateDocumentUseCase } from '../documents/create-document.useCase';
import { DeleteDocumentUseCase } from '../documents/delete-document.useCase';
import { SearchDocumentsUseCase } from '../documents/search-documents.useCase';
import { GetDashboardStatsUseCase } from '../dashboard/get-dashboard-stats.useCase';
import { CreateFolderUseCase } from '../folders/create-folder.useCase';
import { DeleteFolderUseCase } from '../folders/delete-folder.useCase';
import { CheckFolderAccessUseCase } from '../folders/check-folder-access.useCase';
import { RecalculateFolderDepartmentsPublisher } from '../../events/recalculate-folder-departments.publisher';
import { ListTrashUseCase } from './list-trash.useCase';
import { PermanentDeleteUseCase } from './permanent-delete.useCase';
import { RestoreItemUseCase } from './restore-item.useCase';
import { TrashAccessService, TrashItemType } from './trash-access.service';

/**
 * A document's whole life through the trash, driven through the same use
 * cases (and the same access check) the controllers call, with S3 mocked.
 * At every step another organization trying the same id fails and changes
 * nothing.
 */
describe('Trash journeys', () => {
  let module: TestingModule;
  const { s3, deletedKeys } = createS3Spy();

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        UploadFileUseCase,
        SaveFileRecordUseCase,
        StorageQuotaService,
        DeleteFileUseCase,
        CheckProductActiveUseCase,
        DocumentVersionCreatedPublisher,
        DocumentCreatedPublisher,
        RecalculateDocumentDepartmentsPublisher,
        CheckDocumentAccessUseCase,
        CreateDocumentUseCase,
        DeleteDocumentUseCase,
        SearchDocumentsUseCase,
        GetDashboardStatsUseCase,
        ListTrashUseCase,
        TrashAccessService,
        RestoreItemUseCase,
        PermanentDeleteUseCase,
        AuditService,
        SecurityAlertService,
        CreateFolderUseCase,
        DeleteFolderUseCase,
        CheckFolderAccessUseCase,
        RecalculateFolderDepartmentsPublisher,
      ],
    })
      .overrideProvider('S3_CLIENT')
      .useValue(s3)
      .compile();
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(() => {
    s3.send.mockReset();
    s3.send.mockResolvedValue({});
  });

  /** What the restore / permanent-delete controllers do. */
  const restoreRoute = async (
    organizationId: string,
    userId: string,
    itemType: TrashItemType,
    itemId: string,
  ) => {
    await module
      .get(TrashAccessService)
      .assertVisible({ organizationId, userId, itemType, itemId });
    await module
      .get(RestoreItemUseCase)
      .execute({ organizationId, itemType, itemId });
  };
  const purgeRoute = async (
    organizationId: string,
    userId: string,
    itemType: TrashItemType,
    itemId: string,
  ) => {
    await module
      .get(TrashAccessService)
      .assertVisible({ organizationId, userId, itemType, itemId });
    await module
      .get(PermanentDeleteUseCase)
      .execute({ organizationId, itemType, itemId });
  };

  it('a document goes through the trash twice, then is gone everywhere — and the other organization can never touch it', async () => {
    const a = await createOrgWithUser();
    const b = await createOrgWithUser();
    const name = `Contrato ${randomUUID()}`;

    const searchA = async () =>
      (
        await module.get(SearchDocumentsUseCase).execute({
          organizationId: a.organization.id,
          userId: a.user.id,
          query: name,
        })
      ).documents.map((d) => d.id);
    const trashA = async () =>
      (
        await module.get(ListTrashUseCase).execute({
          organizationId: a.organization.id,
          userId: a.user.id,
        })
      ).items.map((i) => i.id);
    const statsA = () =>
      module.get(GetDashboardStatsUseCase).execute({
        organizationId: a.organization.id,
        userId: a.user.id,
      });

    /**
     * Org B attempts with the document id: with its own org id (the guard
     * would let B through) and with A's org id as a non-member.
     */
    const otherOrgAttempts = async (documentId: string) => {
      const attempts = [
        () =>
          module.get(DeleteDocumentUseCase).execute({
            documentId,
            organizationId: b.organization.id,
            userId: b.user.id,
          }),
        () =>
          restoreRoute(b.organization.id, b.user.id, 'document', documentId),
        () => purgeRoute(b.organization.id, b.user.id, 'document', documentId),
        () =>
          restoreRoute(a.organization.id, b.user.id, 'document', documentId),
        () => purgeRoute(a.organization.id, b.user.id, 'document', documentId),
      ];
      for (const attempt of attempts) {
        await expect(attempt()).rejects.toMatchObject({ status: 404 });
      }
    };

    // 1. Upload the file and create the document
    const uploaded = await module.get(UploadFileUseCase).execute({
      file: {
        originalname: 'contrato.pdf',
        mimetype: 'application/pdf',
        size: 4096,
        buffer: Buffer.from('%PDF-1.4'),
      } as Express.Multer.File,
      folder: 'documents',
      userId: a.user.id,
      organizationId: a.organization.id,
    });
    const created = await module.get(CreateDocumentUseCase).execute({
      organizationId: a.organization.id,
      name,
      createdByUserId: a.user.id,
      storageFileId: uploaded.id,
    });
    const documentId = created.id;
    expect(await searchA()).toEqual([documentId]);
    expect((await statsA()).totalDocuments).toBe(1);
    expect((await statsA()).storageUsed).toBe(4096);
    await otherOrgAttempts(documentId);

    // 2. Move it to the trash
    await module.get(DeleteDocumentUseCase).execute({
      documentId,
      organizationId: a.organization.id,
      userId: a.user.id,
    });
    expect(await searchA()).toEqual([]);
    expect(await trashA()).toContain(documentId);
    expect((await statsA()).totalDocuments).toBe(0);
    expect(await rows.file(uploaded.id)).not.toBeNull();
    await otherOrgAttempts(documentId);

    // 3. Restore it: back in listings with its file
    await restoreRoute(a.organization.id, a.user.id, 'document', documentId);
    expect(await searchA()).toEqual([documentId]);
    expect(await trashA()).not.toContain(documentId);
    expect((await statsA()).storageUsed).toBe(4096);

    // 4. Trash it again
    await module.get(DeleteDocumentUseCase).execute({
      documentId,
      organizationId: a.organization.id,
      userId: a.user.id,
    });
    await otherOrgAttempts(documentId);
    expect(await rows.document(documentId)).not.toBeNull();
    expect(deletedKeys()).toEqual([]);

    // 5. Delete it permanently
    await purgeRoute(a.organization.id, a.user.id, 'document', documentId);

    expect(await rows.document(documentId)).toBeNull();
    expect(await rows.file(uploaded.id)).toBeNull();
    expect(deletedKeys()).toEqual([uploaded.key]);
    expect(await searchA()).toEqual([]);
    expect(await trashA()).not.toContain(documentId);
    expect(await statsA()).toMatchObject({
      totalDocuments: 0,
      storageUsed: 0,
    });

    // 6. Nothing left to act on, for anyone
    await expect(
      restoreRoute(a.organization.id, a.user.id, 'document', documentId),
    ).rejects.toMatchObject({ status: 404, code: 'errors.trash.itemNotFound' });
    await expect(
      purgeRoute(a.organization.id, a.user.id, 'document', documentId),
    ).rejects.toMatchObject({ status: 404, code: 'errors.trash.itemNotFound' });
  });

  it('folder: trash a folder, rescue one document from it, purge the rest', async () => {
    const a = await createOrgWithUser();
    const b = await createOrgWithUser();
    const tag = randomUUID();

    const upload = async (name: string, folderId: string) => {
      const file = await module.get(UploadFileUseCase).execute({
        file: {
          originalname: `${name}.pdf`,
          mimetype: 'application/pdf',
          size: 100,
          buffer: Buffer.from('%PDF-1.4'),
        } as Express.Multer.File,
        folder: 'documents',
        userId: a.user.id,
        organizationId: a.organization.id,
      });
      const doc = await module.get(CreateDocumentUseCase).execute({
        organizationId: a.organization.id,
        name: `${name} ${tag}`,
        createdByUserId: a.user.id,
        storageFileId: file.id,
        folderId,
      });
      return { doc, file };
    };

    const folder = await module.get(CreateFolderUseCase).execute({
      organizationId: a.organization.id,
      name: `Contratos ${tag}`,
      creator: { userId: a.user.id },
    });
    const keep = await upload('Manter', folder.id);
    const lose = await upload('Descartar', folder.id);

    // Trash the folder: both documents go with it
    await module.get(DeleteFolderUseCase).execute({
      folderId: folder.id,
      organizationId: a.organization.id,
      userId: a.user.id,
    });
    expect((await rows.document(keep.doc.id))!.deletedAt).not.toBeNull();

    // Org B cannot purge or restore the folder
    for (const [orgId, userId] of [
      [b.organization.id, b.user.id],
      [a.organization.id, b.user.id],
    ]) {
      await expect(
        purgeRoute(orgId, userId, 'folder', folder.id),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.trash.itemNotFound',
      });
      await expect(
        restoreRoute(orgId, userId, 'folder', folder.id),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.trash.itemNotFound',
      });
    }

    // Rescue one document: its folder is still trashed, so it lands at root
    await restoreRoute(a.organization.id, a.user.id, 'document', keep.doc.id);
    const rescued = await rows.document(keep.doc.id);
    expect(rescued!.deletedAt).toBeNull();
    expect(rescued!.folderId).toBeNull();
    const found = await module.get(SearchDocumentsUseCase).execute({
      organizationId: a.organization.id,
      userId: a.user.id,
      query: tag,
    });
    expect(found.documents.map((d) => d.id)).toEqual([keep.doc.id]);

    // Purge the folder: the other document and its file go, the rescued one stays
    await purgeRoute(a.organization.id, a.user.id, 'folder', folder.id);

    expect(await rows.folder(folder.id)).toBeNull();
    expect(await rows.document(lose.doc.id)).toBeNull();
    expect(await rows.file(lose.file.id)).toBeNull();
    expect(await rows.document(keep.doc.id)).not.toBeNull();
    expect(await rows.file(keep.file.id)).not.toBeNull();
    expect(deletedKeys()).toEqual([lose.file.key]);
  });
});
