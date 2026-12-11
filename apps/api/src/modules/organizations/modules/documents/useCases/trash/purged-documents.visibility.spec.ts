import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createSignatureRequest } from '../../../../../../../tests/factories/signature-request.factory';
import { createSignatureRequestSigner } from '../../../../../../../tests/factories/signature-request-signer.factory';
import { createDocumentDate } from '../../../../../../../tests/factories/documentDate.factory';
import { createDocumentDepartment } from '../../../../../../../tests/factories/documentDepartment.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { appendMemberToDepartment } from '../../../../../../../tests/factories/organizationMemberDepartment.factory';
import {
  createDepartment,
  createDocumentWithFiles,
  createOrgWithUser,
  createS3Spy,
  rows,
} from '../../../../../../../tests/helpers/documents';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import SignatureBatch from '../../../../../../database/models/signature-batch.model';
import { SignatureRequestStatus } from '../../../../../../database/models/signature-request.model';
import { SignerStatus } from '../../../../../../database/models/signature-request-signer.model';
import { Signature } from '../../../../../../database/models/signature.model';
import { SignedDocumentVersion } from '../../../../../../database/models/signed-document-version.model';
import { AuditService } from '../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../audit/services/security-alert.service';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';
import { CalculateStorageUseCase } from '../../../../../storage/useCases/calculate-storage.useCase';
import { FileAccessService } from '../../../../../storage/services/file-access.service';
import { CheckProductActiveUseCase } from '../../../products/useCases/check-product-active.useCase';
import { ListDepartmentExclusiveItemsUseCase } from '../../../departments/useCases/list-department-exclusive-items.useCase';
import { ListSignatureRequestsUseCase } from '../../../document-signer/useCases/list-signature-requests.useCase';
import { GetSignatureRequestUseCase } from '../../../document-signer/useCases/get-signature-request.useCase';
import { GetSignatureBatchUseCase } from '../../../document-signer/useCases/get-signature-batch.useCase';
import { ListSignatureBatchesUseCase } from '../../../document-signer/useCases/list-signature-batches.useCase';
import { ListSignedVersionsUseCase } from '../../../document-signer/useCases/list-signed-versions.useCase';
import { ValidateSignedDocumentUseCase } from '../../../document-signer/useCases/validate-signed-document.useCase';
import { EmailPasswordSignatureProvider } from '../../../document-signer/services/email-password-signature-provider.service';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';
import { SearchDocumentsUseCase } from '../documents/search-documents.useCase';
import { GetDashboardStatsUseCase } from '../dashboard/get-dashboard-stats.useCase';
import { GetImportantDatesUseCase } from '../dashboard/get-important-dates.useCase';
import { GetRecentActivitiesUseCase } from '../dashboard/get-recent-activities.useCase';
import { ListTrashUseCase } from './list-trash.useCase';
import { PermanentDeleteUseCase } from './permanent-delete.useCase';
import { RestoreItemUseCase } from './restore-item.useCase';
import { TrashAccessService } from './trash-access.service';

/**
 * A document purged from the trash after being sent for signature keeps its
 * rows and files, but must be unreachable through every organization read
 * path. Each check sits next to a live control document that IS returned, so
 * an empty result can't pass by accident.
 */
describe('Purged documents are unreachable for the organization', () => {
  let module: TestingModule;
  const { s3 } = createS3Spy();

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        PermanentDeleteUseCase,
        DeleteFileUseCase,
        AuditService,
        SecurityAlertService,
        ListTrashUseCase,
        TrashAccessService,
        RestoreItemUseCase,
        CheckProductActiveUseCase,
        CheckDocumentAccessUseCase,
        SearchDocumentsUseCase,
        GetDashboardStatsUseCase,
        GetImportantDatesUseCase,
        GetRecentActivitiesUseCase,
        ListSignatureRequestsUseCase,
        GetSignatureRequestUseCase,
        GetSignatureBatchUseCase,
        ListSignatureBatchesUseCase,
        ListSignedVersionsUseCase,
        ValidateSignedDocumentUseCase,
        {
          provide: EmailPasswordSignatureProvider,
          useValue: { getAuthMethodLabel: () => 'E-mail e senha' },
        },
        FileAccessService,
        ListDepartmentExclusiveItemsUseCase,
        CalculateStorageUseCase,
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

  /**
   * One organization with:
   *  - live: a live document (control), sent for signature in a batch;
   *  - purged: a document sent for signature (in the same batch, signed, with
   *    a signed copy, a due date and a department of its own), trashed and
   *    then purged through PermanentDeleteUseCase;
   *  - withOld: a live document whose old version was sent for signature,
   *    trashed and purged on its own;
   *  - trashed: a plain document still in the trash (control).
   */
  const createFixture = async () => {
    const { organization, user, member } = await createOrgWithUser();
    const organizationId = organization.id;
    const token = randomUUID();
    const name = (label: string) => `Contrato ${token} ${label}`;
    const department = await createDepartment(organizationId);
    await appendMemberToDepartment({
      memberId: member.id,
      departmentId: department.id,
    });
    const batch = await SignatureBatch.create({
      organizationId,
      createdByUserId: user.id,
      totalDocuments: 2,
    } as any);

    const live = await createDocumentWithFiles(organizationId, user.id, {
      name: name('vigente'),
      size: 1000,
    });
    const liveRequest = await createSignatureRequest({
      data: {
        organizationId,
        documentId: live.document.id,
        documentVersionId: live.versions[0].id,
        requestedByUserId: user.id,
        batchId: batch.id,
      },
    });

    const purged = await createDocumentWithFiles(organizationId, user.id, {
      name: name('apagado'),
      deletedAt: new Date(),
      size: 20_000,
    });
    const purgedRequest = await createSignatureRequest({
      data: {
        organizationId,
        documentId: purged.document.id,
        documentVersionId: purged.versions[0].id,
        requestedByUserId: user.id,
        batchId: batch.id,
        status: SignatureRequestStatus.COMPLETED,
      },
    });
    const signer = await createSignatureRequestSigner({
      data: {
        signatureRequestId: purgedRequest.id,
        status: SignerStatus.SIGNED,
        signedAt: new Date(),
        name: 'Fulana de Tal',
      },
    });
    await Signature.create({
      signatureRequestId: purgedRequest.id,
      signerId: signer.id,
    } as any);
    const signedFile = await createStorageFile({
      data: {
        organizationId,
        uploadedBy: user.id,
        key: `signed-documents/${randomUUID()}.pdf`,
        size: 300_000,
      },
    });
    const visualHash = randomUUID().replace(/-/g, '');
    await SignedDocumentVersion.create({
      signatureRequestId: purgedRequest.id,
      documentId: purged.document.id,
      originalVersionId: purged.versions[0].id,
      storageFileId: signedFile.id,
      documentHash: randomUUID().replace(/-/g, ''),
      visualDocumentHash: visualHash,
      hashAlgorithm: 'sha256',
      signaturesCount: 1,
    } as any);
    const soon = new Date(Date.now() + 5 * 86_400_000);
    await createDocumentDate({
      data: {
        documentId: purged.document.id,
        createdByUserId: user.id,
        label: 'Vencimento',
        date: soon,
      },
    });
    await createDocumentDate({
      data: {
        documentId: live.document.id,
        createdByUserId: user.id,
        label: 'Vencimento',
        date: soon,
      },
    });
    await createDocumentDepartment({
      data: { documentId: purged.document.id, departmentId: department.id },
    });
    await createDocumentDepartment({
      data: { documentId: live.document.id, departmentId: department.id },
    });

    const withOld = await createDocumentWithFiles(organizationId, user.id, {
      name: name('versoes'),
      versions: 2,
      size: 4_000,
    });
    const oldVersionRequest = await createSignatureRequest({
      data: {
        organizationId,
        documentId: withOld.document.id,
        documentVersionId: withOld.versions[0].id,
        requestedByUserId: user.id,
        status: SignatureRequestStatus.COMPLETED,
      },
    });
    await DocumentVersion.unscoped().update(
      { deletedAt: new Date() },
      { where: { id: withOld.versions[0].id } },
    );

    const trashed = await createDocumentWithFiles(organizationId, user.id, {
      name: name('lixeira'),
      deletedAt: new Date(),
      size: 50,
    });
    await trashed.document.update({ deletedByMemberId: member.id });

    const purge = module.get(PermanentDeleteUseCase);
    await purge.execute({
      organizationId,
      itemType: 'document',
      itemId: purged.document.id,
      userId: user.id,
    });
    await purge.execute({
      organizationId,
      itemType: 'version',
      itemId: withOld.versions[0].id,
      userId: user.id,
    });

    return {
      organizationId,
      user,
      token,
      department,
      batch,
      live,
      liveRequest,
      purged,
      purgedRequest,
      signedFile,
      visualHash,
      withOld,
      oldVersionRequest,
      trashed,
    };
  };
  let f: Awaited<ReturnType<typeof createFixture>>;
  beforeAll(async () => {
    f = await createFixture();
  });

  it('the rows and files are still there (kept as evidence)', async () => {
    expect(
      (await rows.document(f.purged.document.id))!.purgedAt,
    ).not.toBeNull();
    expect(await rows.file(f.purged.files[0].id)).not.toBeNull();
    expect(await rows.file(f.signedFile.id)).not.toBeNull();
    expect(
      (await rows.version(f.withOld.versions[0].id))!.purgedAt,
    ).not.toBeNull();
    expect(s3.send).not.toHaveBeenCalled();
  });

  describe('trash', () => {
    it('is not listed (documents nor versions); the plain trashed document is', async () => {
      const { items } = await module.get(ListTrashUseCase).execute({
        organizationId: f.organizationId,
        userId: f.user.id,
      });
      const ids = items.map((i) => i.id);
      expect(ids).toContain(f.trashed.document.id);
      expect(ids).not.toContain(f.purged.document.id);
      expect(ids).not.toContain(f.withOld.versions[0].id);
    });

    it('cannot be restored, purged again or acted on', async () => {
      const access = module.get(TrashAccessService);
      const restore = module.get(RestoreItemUseCase);
      const purge = module.get(PermanentDeleteUseCase);
      for (const [itemType, itemId, restoreCode, purgeCode] of [
        [
          'document',
          f.purged.document.id,
          'errors.trash.documentNotFound',
          'errors.trash.documentNotFound',
        ],
        [
          'version',
          f.withOld.versions[0].id,
          'errors.trash.versionOrDocumentDeleted',
          'errors.trash.versionNotFound',
        ],
      ] as const) {
        const target = { organizationId: f.organizationId, itemType, itemId };
        await expect(
          access.assertVisible({ ...target, userId: f.user.id }),
        ).rejects.toMatchObject({
          status: 404,
          code: 'errors.trash.itemNotFound',
        });
        await expect(restore.execute(target)).rejects.toMatchObject({
          status: 404,
          code: restoreCode,
        });
        await expect(purge.execute(target)).rejects.toMatchObject({
          status: 404,
          code: purgeCode,
        });
      }
      expect(
        (await rows.document(f.purged.document.id))!.purgedAt,
      ).not.toBeNull();
    });
  });

  it('is not found by search', async () => {
    const { documents } = await module.get(SearchDocumentsUseCase).execute({
      organizationId: f.organizationId,
      userId: f.user.id,
      query: f.token,
    });
    expect(documents.map((d) => d.id).sort()).toEqual(
      [f.live.document.id, f.withOld.document.id].sort(),
    );
  });

  describe('dashboard', () => {
    it('stats count only the live documents and their live versions', async () => {
      const stats = await module.get(GetDashboardStatsUseCase).execute({
        organizationId: f.organizationId,
        userId: f.user.id,
      });
      expect(stats.totalDocuments).toBe(2);
      expect(stats.storageUsed).toBe(1000 + 4000);
    });

    it('important dates leave it out', async () => {
      const { dates } = await module.get(GetImportantDatesUseCase).execute({
        organizationId: f.organizationId,
        userId: f.user.id,
        type: 'all',
        limit: 100,
      });
      expect(dates.map((d) => d.documentId)).toEqual([f.live.document.id]);
    });

    it('recent activities leave it out', async () => {
      const { activities } = await module
        .get(GetRecentActivitiesUseCase)
        .execute({
          organizationId: f.organizationId,
          userId: f.user.id,
          limit: 50,
          days: 30,
        });
      const documentIds = new Set(activities.map((a) => a.documentId));
      expect(documentIds.has(f.live.document.id)).toBe(true);
      expect(documentIds.has(f.purged.document.id)).toBe(false);
    });
  });

  describe('signatures', () => {
    it('its requests (and those on a purged version) are not listed, even for the requester', async () => {
      const { data, total } = await module
        .get(ListSignatureRequestsUseCase)
        .execute({ organizationId: f.organizationId, userId: f.user.id });
      expect(data.map((r) => r.id)).toEqual([f.liveRequest.id]);
      expect(total).toBe(1);
    });

    it('its requests cannot be opened', async () => {
      const get = module.get(GetSignatureRequestUseCase);
      await expect(
        get.execute({
          organizationId: f.organizationId,
          signatureRequestId: f.liveRequest.id,
        } as any),
      ).resolves.toMatchObject({ id: f.liveRequest.id });
      for (const request of [f.purgedRequest, f.oldVersionRequest]) {
        await expect(
          get.execute({
            organizationId: f.organizationId,
            signatureRequestId: request.id,
          } as any),
        ).rejects.toMatchObject({ status: 404 });
      }
    });

    it('batches leave it out of the list and the statistics', async () => {
      const batch = await module.get(GetSignatureBatchUseCase).execute({
        organizationId: f.organizationId,
        batchId: f.batch.id,
        userId: f.user.id,
      });
      expect(batch.signatureRequests.map((r) => r.id)).toEqual([
        f.liveRequest.id,
      ]);
      expect(batch.statistics.completed).toBe(0);
      expect(batch.statistics.pending).toBe(1);

      const { batches } = await module
        .get(ListSignatureBatchesUseCase)
        .execute({ organizationId: f.organizationId });
      const listed = batches.find((b) => b.id === f.batch.id)!;
      expect(listed.statistics).toMatchObject({ pending: 1, completed: 0 });
    });

    it('its signed versions cannot be listed', async () => {
      await expect(
        module
          .get(ListSignedVersionsUseCase)
          .execute(f.organizationId, f.purged.document.id),
      ).rejects.toMatchObject({ status: 404 });
    });

    it('public validation of the signed file still works (evidence for third parties)', async () => {
      const result = await module
        .get(ValidateSignedDocumentUseCase)
        .execute({ visualDocumentHash: f.visualHash });
      expect(result.documentName).toBe(f.purged.document.name);
      expect(result.signatures.map((s) => s.signerName)).toEqual([
        'Fulana de Tal',
      ]);
    });
  });

  it('its files (original and signed copy) cannot be opened', async () => {
    const files = module.get(FileAccessService);
    expect(
      await files.ownerIfAllowed(f.live.files[0].id, f.user.id),
    ).not.toBeNull();
    for (const fileId of [
      f.purged.files[0].id,
      f.signedFile.id,
      f.withOld.files[0].id,
    ]) {
      expect(await files.ownerIfAllowed(fileId, f.user.id)).toBeNull();
    }
  });

  it("is not among the department's exclusive items (e.g. before deleting the department)", async () => {
    const { items } = await module
      .get(ListDepartmentExclusiveItemsUseCase)
      .execute({
        organizationId: f.organizationId,
        departmentId: f.department.id,
      });
    expect(items.map((i) => i.id)).toEqual([f.live.document.id]);
  });

  it('its files no longer count towards the organization storage (usage, billing)', async () => {
    const usage = await module
      .get(CalculateStorageUseCase)
      .execute({ organizationId: f.organizationId });
    // live (1000) + withOld current version (4000) + plain trashed (50);
    // not the purged original (20 000), its signed copy (300 000) nor the
    // purged old version (4000).
    expect(usage.storageBytes).toBe(1000 + 4000 + 50);
    expect(usage.fileCount).toBe(3);
  });

  it('restoring a trashed document leaves its purged old version purged', async () => {
    const { organization, user } = await createOrgWithUser();
    const doc = await createDocumentWithFiles(organization.id, user.id, {
      versions: 2,
    });
    await createSignatureRequest({
      data: {
        organizationId: organization.id,
        documentId: doc.document.id,
        documentVersionId: doc.versions[0].id,
        requestedByUserId: user.id,
      },
    });
    await DocumentVersion.unscoped().update(
      { deletedAt: new Date() },
      { where: { id: doc.versions[0].id } },
    );
    await module.get(PermanentDeleteUseCase).execute({
      organizationId: organization.id,
      itemType: 'version',
      itemId: doc.versions[0].id,
    });
    // The whole document goes to the trash and comes back
    const deletedAt = new Date();
    await rows.document(doc.document.id).then((d) => d!.update({ deletedAt }));
    await DocumentVersion.unscoped().update(
      { deletedAt },
      { where: { documentId: doc.document.id, deletedAt: null } },
    );

    await module.get(RestoreItemUseCase).execute({
      organizationId: organization.id,
      itemType: 'document',
      itemId: doc.document.id,
    });

    const [old, current] = await Promise.all(
      doc.versions.map((v) => rows.version(v.id)),
    );
    expect(current!.deletedAt).toBeNull();
    expect(old!.deletedAt).not.toBeNull();
    expect(old!.purgedAt).not.toBeNull();
  });
});
