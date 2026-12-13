import { AdvisoryLockService } from '../../../../../shared/locks/advisory-lock.service';
import { WorkerScopedAdvisoryLockService } from '../../../../../../tests/mocks/workerScopedAdvisoryLock';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { Logger } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { Op } from 'sequelize';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentFolder } from '../../../../../../tests/factories/documentFolder.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { createSignatureRequest } from '../../../../../../tests/factories/signature-request.factory';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import Document from '../../../../../database/models/document.model';
import DocumentFolder from '../../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import StorageFile from '../../../../../database/models/storage-file.model';
import AuditLog from '../../../../../database/models/audit-log.model';
import { SignatureRequestStatus } from '../../../../../database/models/signature-request.model';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditService } from '../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../audit/services/security-alert.service';
import { DeleteFileUseCase } from '../../../../storage/useCases/deleteFile.useCase';
import { CleanupTrashConsumer } from '../../../../scheduled-jobs/consumers/cleanup-trash.consumer';
import { PermanentDeleteUseCase } from '../useCases/trash/permanent-delete.useCase';
import { DeleteDocumentUseCase } from '../useCases/documents/delete-document.useCase';
import { CheckDocumentAccessUseCase } from '../useCases/check-document-access.useCase';
import { CleanupTrashTask } from './cleanup-trash.task';

const DAY = 24 * 60 * 60 * 1000;
/** Comfortably past / inside the 30-day retention, whatever the run time. */
const expired = () => new Date(Date.now() - 30 * DAY - 60 * 60 * 1000);
const notYetExpired = () => new Date(Date.now() - 30 * DAY + 60 * 60 * 1000);

/**
 * The cleanup runs over every organization's trash, so this file is the only
 * spec that runs it (no other spec can purge our rows mid-test) and every
 * assertion is about rows / S3 keys this file created.
 */
describe('CleanupTrashTask (trash retention)', () => {
  let module: TestingModule;
  let task: CleanupTrashTask;
  const s3 = { send: jest.fn() };

  const deletedKeys = () =>
    s3.send.mock.calls
      .map(([command]) => command)
      .filter((command) => command instanceof DeleteObjectCommand)
      .map((command: DeleteObjectCommand) => command.input.Key);

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CleanupTrashTask,
        CleanupTrashConsumer,
        PermanentDeleteUseCase,
        DeleteFileUseCase,
        AuditService,
        SecurityAlertService,
        DeleteDocumentUseCase,
        CheckDocumentAccessUseCase,
      ],
    })
      .overrideProvider(AdvisoryLockService)
      .useClass(WorkerScopedAdvisoryLockService)
      .overrideProvider('S3_CLIENT')
      .useValue(s3)
      .compile();

    task = module.get(CleanupTrashTask);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(() => {
    s3.send.mockReset();
    s3.send.mockResolvedValue({});
  });

  const createOrgWithUser = async () => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    const user = await createUser({ data: {} });
    const member = await createOrganizationMember({
      data: { organizationId: organization.id, userId: user.id },
    });
    return { organization, user, member };
  };

  /** A document with one version backed by a storage file. */
  const createDocumentWithFile = async (
    organizationId: string,
    userId: string,
    {
      deletedAt = null,
      folderId = null,
      versionDeletedAt,
    }: {
      deletedAt?: Date | null;
      folderId?: string | null;
      versionDeletedAt?: Date | null;
    } = {},
  ) => {
    const file = await createStorageFile({
      data: {
        organizationId,
        uploadedBy: userId,
        key: `documents/${randomUUID()}.pdf`,
      },
    });
    const document = await createDocument({
      data: { organizationId, createdByUserId: userId, deletedAt, folderId },
    });
    const version = await createDocumentVersion({
      data: {
        documentId: document.id,
        storageFileId: file.id,
        uploadedByUserId: userId,
        deletedAt:
          versionDeletedAt === undefined ? deletedAt : versionDeletedAt,
      },
    });
    return { document, version, file };
  };

  const documentExists = async (id: string) =>
    (await Document.unscoped().findByPk(id)) !== null;
  const versionExists = async (id: string) =>
    (await DocumentVersion.unscoped().findByPk(id)) !== null;
  const fileExists = async (id: string) =>
    (await StorageFile.findByPk(id)) !== null;
  const folderExists = async (id: string) =>
    (await DocumentFolder.unscoped().findByPk(id)) !== null;

  it('purges a document trashed more than 30 days ago: rows, file record and S3 object', async () => {
    const { organization, user } = await createOrgWithUser();
    const { document, version, file } = await createDocumentWithFile(
      organization.id,
      user.id,
      { deletedAt: expired() },
    );

    await task.handleCron();

    expect(await documentExists(document.id)).toBe(false);
    expect(await versionExists(version.id)).toBe(false);
    expect(await fileExists(file.id)).toBe(false);
    expect(deletedKeys()).toContain(file.key);

    const audit = await AuditLog.findAll({
      where: {
        organizationId: organization.id,
        resourceId: document.id,
        action: AuditAction.PERMANENT_DELETE,
      },
    });
    expect(audit).toHaveLength(1);
    expect(audit[0].isSystemAction).toBe(true);
    // a stable code, translated when read
    expect(audit[0].metadata.actor).toEqual({
      type: 'system',
      name: 'system:trashCleanup',
    });
    expect(audit[0].metadata.reason).toBe('system:trashOlderThan30Days');
  });

  it('keeps items still inside the retention window and items not in the trash', async () => {
    const { organization, user } = await createOrgWithUser();
    const recent = await createDocumentWithFile(organization.id, user.id, {
      deletedAt: notYetExpired(),
    });
    const active = await createDocumentWithFile(organization.id, user.id);
    const recentFolder = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        deletedAt: notYetExpired(),
      },
    });

    await task.handleCron();

    expect(await documentExists(recent.document.id)).toBe(true);
    expect(await fileExists(recent.file.id)).toBe(true);
    expect(await documentExists(active.document.id)).toBe(true);
    expect(await folderExists(recentFolder.id)).toBe(true);
    expect(deletedKeys()).not.toContain(recent.file.key);
    expect(deletedKeys()).not.toContain(active.file.key);
  });

  it("only touches the expired items: another organization's documents survive", async () => {
    const orgA = await createOrgWithUser();
    const orgB = await createOrgWithUser();
    const expiredInA = await createDocumentWithFile(
      orgA.organization.id,
      orgA.user.id,
      { deletedAt: expired() },
    );
    const activeInB = await createDocumentWithFile(
      orgB.organization.id,
      orgB.user.id,
    );
    const recentInB = await createDocumentWithFile(
      orgB.organization.id,
      orgB.user.id,
      { deletedAt: notYetExpired() },
    );

    await task.handleCron();

    expect(await documentExists(expiredInA.document.id)).toBe(false);
    expect(await documentExists(activeInB.document.id)).toBe(true);
    expect(await documentExists(recentInB.document.id)).toBe(true);
    expect(deletedKeys()).toEqual(
      expect.not.arrayContaining([activeInB.file.key, recentInB.file.key]),
    );
  });

  it('purges an expired folder tree with the documents inside it', async () => {
    const { organization, user } = await createOrgWithUser();
    const deletedAt = expired();
    const parent = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        deletedAt,
      },
    });
    const child = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        parentFolderId: parent.id,
        deletedAt,
      },
    });
    const inChild = await createDocumentWithFile(organization.id, user.id, {
      deletedAt,
      folderId: child.id,
    });

    await task.handleCron();

    expect(await folderExists(parent.id)).toBe(false);
    expect(await folderExists(child.id)).toBe(false);
    expect(await documentExists(inChild.document.id)).toBe(false);
    expect(deletedKeys()).toContain(inChild.file.key);
  });

  it('purges an expired old version of a live document and keeps the document', async () => {
    const { organization, user } = await createOrgWithUser();
    const { document, version: current } = await createDocumentWithFile(
      organization.id,
      user.id,
    );
    const oldFile = await createStorageFile({
      data: {
        organizationId: organization.id,
        uploadedBy: user.id,
        key: `documents/${randomUUID()}.pdf`,
      },
    });
    const oldVersion = await createDocumentVersion({
      data: {
        documentId: document.id,
        storageFileId: oldFile.id,
        uploadedByUserId: user.id,
        versionNumber: 2,
        deletedAt: expired(),
      },
    });

    await task.handleCron();

    expect(await versionExists(oldVersion.id)).toBe(false);
    expect(await fileExists(oldFile.id)).toBe(false);
    expect(deletedKeys()).toContain(oldFile.key);
    expect(await documentExists(document.id)).toBe(true);
    expect(await versionExists(current.id)).toBe(true);

    // the entry holds the document's name and the number, not a Portuguese sentence
    const audit = await AuditLog.findOne({
      where: {
        organizationId: organization.id,
        resourceId: oldVersion.id,
        action: AuditAction.PERMANENT_DELETE,
      },
    });
    expect(audit!.metadata.details).toMatchObject({
      name: document.name,
      versionNumber: 2,
    });
  });

  it('keeps going when one item fails (S3 outage on one key does not stop the rest)', async () => {
    const { organization, user } = await createOrgWithUser();
    const first = await createDocumentWithFile(organization.id, user.id, {
      deletedAt: expired(),
    });
    const second = await createDocumentWithFile(organization.id, user.id, {
      deletedAt: expired(),
    });
    s3.send.mockImplementation(async (command: DeleteObjectCommand) => {
      if (command.input.Key === first.file.key) throw new Error('S3 timeout');
      return {};
    });

    await task.handleCron();

    expect(await documentExists(first.document.id)).toBe(false);
    expect(await documentExists(second.document.id)).toBe(false);
    expect(deletedKeys()).toContain(second.file.key);
  });

  it('purges but keeps an expired document sent for signature, once: no S3 delete, no error on later runs', async () => {
    // Before: signature_requests.document_version_id (ON DELETE RESTRICT)
    // made the delete fail, so the document stayed in the trash and the
    // cleanup logged the same error every day.
    const { organization, user } = await createOrgWithUser();
    const { document, version, file } = await createDocumentWithFile(
      organization.id,
      user.id,
      { deletedAt: expired() },
    );
    await createSignatureRequest({
      data: {
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: version.id,
        requestedByUserId: user.id,
        status: SignatureRequestStatus.COMPLETED,
      },
    });
    const errors = jest.spyOn(Logger.prototype, 'error');

    await task.handleCron();
    await task.handleCron();

    const kept = await Document.unscoped().findByPk(document.id);
    expect(kept!.purgedAt).toBeInstanceOf(Date);
    expect(kept!.purgedByUserId).toBeNull();
    expect(await versionExists(version.id)).toBe(true);
    expect(await fileExists(file.id)).toBe(true);
    expect(deletedKeys()).not.toContain(file.key);
    expect(
      errors.mock.calls.filter(([message]) =>
        String(message).includes(document.id),
      ),
    ).toEqual([]);
    errors.mockRestore();

    // One trash entry (with what was kept) and one document entry, once
    const trashEntries = await AuditLog.findAll({
      where: {
        organizationId: organization.id,
        resourceId: document.id,
        action: AuditAction.PERMANENT_DELETE,
      },
      order: [['resourceType', 'ASC']],
    });
    expect(trashEntries.map((e) => e.resourceType)).toEqual([
      'document',
      'trash',
    ]);
    expect(trashEntries[1].metadata.details.retained).toEqual([
      { itemType: 'document', id: document.id, name: document.name },
    ]);
  });

  it('is safe to run twice (retried cron message): the second run finds nothing of ours', async () => {
    const { organization, user } = await createOrgWithUser();
    const { document, file } = await createDocumentWithFile(
      organization.id,
      user.id,
      { deletedAt: expired() },
    );

    await task.handleCron();
    s3.send.mockClear();
    await task.handleCron();

    expect(await documentExists(document.id)).toBe(false);
    expect(deletedKeys()).not.toContain(file.key);
    expect(
      await AuditLog.count({
        where: {
          organizationId: organization.id,
          resourceId: document.id,
          action: AuditAction.PERMANENT_DELETE,
        },
      }),
    ).toBe(1);
  });

  describe('journey: delete → retention passes → cron message purges', () => {
    it('a document moved to the trash is purged only after 30 days, for its organization only', async () => {
      const orgA = await createOrgWithUser();
      const orgB = await createOrgWithUser();
      const target = await createDocumentWithFile(
        orgA.organization.id,
        orgA.user.id,
      );
      const otherOrgDoc = await createDocumentWithFile(
        orgB.organization.id,
        orgB.user.id,
      );

      // 1. User moves the document to the trash (real use case)
      await module.get(DeleteDocumentUseCase).execute({
        documentId: target.document.id,
        organizationId: orgA.organization.id,
        userId: orgA.user.id,
      });
      const trashed = await Document.scope('onlyDeleted').findByPk(
        target.document.id,
      );
      expect(trashed?.deletedAt).toBeInstanceOf(Date);

      // 2. Next day's cron: still inside retention, nothing happens
      const consumer = module.get(CleanupTrashConsumer);
      await consumer.handleCleanupTrash({
        triggeredAt: new Date().toISOString(),
        triggeredBy: 'eventbridge',
      });
      expect(await documentExists(target.document.id)).toBe(true);
      expect(deletedKeys()).not.toContain(target.file.key);

      // 3. 30 days pass
      await Document.unscoped().update(
        { deletedAt: expired() },
        { where: { id: target.document.id } },
      );
      await DocumentVersion.unscoped().update(
        { deletedAt: expired() },
        {
          where: {
            documentId: target.document.id,
            deletedAt: { [Op.ne]: null },
          },
        },
      );

      // 4. The cron message purges it
      await consumer.handleCleanupTrash({
        triggeredAt: new Date().toISOString(),
        triggeredBy: 'eventbridge',
      });

      expect(await documentExists(target.document.id)).toBe(false);
      expect(await versionExists(target.version.id)).toBe(false);
      expect(await fileExists(target.file.id)).toBe(false);
      expect(deletedKeys()).toContain(target.file.key);

      expect(await documentExists(otherOrgDoc.document.id)).toBe(true);
      expect(await fileExists(otherOrgDoc.file.id)).toBe(true);
      expect(deletedKeys()).not.toContain(otherOrgDoc.file.key);
    });
  });
});
