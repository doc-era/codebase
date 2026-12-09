import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createSignatureRequest } from '../../../../../../../tests/factories/signature-request.factory';
import { createDocumentDepartment } from '../../../../../../../tests/factories/documentDepartment.factory';
import { createDocumentFolderDepartment } from '../../../../../../../tests/factories/documentFolderDepartment.factory';
import {
  addMember,
  createDepartment,
  createDocumentWithFiles,
  createFolder,
  createOrgWithUser,
  createS3Spy,
  rows,
} from '../../../../../../../tests/helpers/documents';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import { AuditService } from '../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../audit/services/security-alert.service';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';
import { EmptyTrashUseCase } from './empty-trash.useCase';
import { PermanentDeleteUseCase } from './permanent-delete.useCase';
import { TrashAccessService } from './trash-access.service';

describe('EmptyTrashUseCase', () => {
  let module: TestingModule;
  let emptyTrash: EmptyTrashUseCase;
  const { s3, deletedKeys } = createS3Spy();

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        EmptyTrashUseCase,
        PermanentDeleteUseCase,
        AuditService,
        SecurityAlertService,
        TrashAccessService,
        DeleteFileUseCase,
      ],
    })
      .overrideProvider('S3_CLIENT')
      .useValue(s3)
      .compile();
    emptyTrash = module.get(EmptyTrashUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(() => {
    s3.send.mockReset();
    s3.send.mockResolvedValue({});
  });

  /**
   * In the trash: a loose document (2 versions), a folder tree with a
   * document in each level, and an old version of a live document.
   * Not in the trash: that live document (current version) and a live folder.
   */
  const createTrashFixture = async (organizationId: string, userId: string) => {
    const deletedAt = new Date();
    const loose = await createDocumentWithFiles(organizationId, userId, {
      deletedAt,
      versions: 2,
    });
    const parent = await createFolder(organizationId, userId, { deletedAt });
    const child = await createFolder(organizationId, userId, {
      deletedAt,
      parentFolderId: parent.id,
    });
    const inParent = await createDocumentWithFiles(organizationId, userId, {
      deletedAt,
      folderId: parent.id,
    });
    const inChild = await createDocumentWithFiles(organizationId, userId, {
      deletedAt,
      folderId: child.id,
    });
    const live = await createDocumentWithFiles(organizationId, userId, {
      versions: 2,
    });
    await DocumentVersion.unscoped().update(
      { deletedAt },
      { where: { id: live.versions[0].id } },
    );
    const liveFolder = await createFolder(organizationId, userId);
    return { loose, parent, child, inParent, inChild, live, liveFolder };
  };

  it('purges everything in the trash and nothing else, deleting exactly those S3 keys', async () => {
    const { organization, user } = await createOrgWithUser();
    const t = await createTrashFixture(organization.id, user.id);

    await emptyTrash.execute({
      organizationId: organization.id,
      userId: user.id,
    });

    for (const d of [t.loose, t.inParent, t.inChild]) {
      expect(await rows.document(d.document.id)).toBeNull();
      for (const f of d.files) expect(await rows.file(f.id)).toBeNull();
    }
    expect(await rows.folder(t.parent.id)).toBeNull();
    expect(await rows.folder(t.child.id)).toBeNull();
    expect(await rows.version(t.live.versions[0].id)).toBeNull();

    expect(await rows.document(t.live.document.id)).not.toBeNull();
    expect(await rows.version(t.live.versions[1].id)).not.toBeNull();
    expect(await rows.file(t.live.files[1].id)).not.toBeNull();
    expect(await rows.folder(t.liveFolder.id)).not.toBeNull();

    expect(deletedKeys().sort()).toEqual(
      [
        ...t.loose.files,
        ...t.inParent.files,
        ...t.inChild.files,
        t.live.files[0],
      ]
        .map((f) => f.key)
        .sort(),
    );
  });

  it("leaves another organization's trash alone", async () => {
    const orgA = await createOrgWithUser();
    const orgB = await createOrgWithUser();
    const foreign = await createTrashFixture(
      orgB.organization.id,
      orgB.user.id,
    );

    await emptyTrash.execute({
      organizationId: orgA.organization.id,
      userId: orgA.user.id,
    });

    for (const d of [foreign.loose, foreign.inParent, foreign.inChild])
      expect(await rows.document(d.document.id)).not.toBeNull();
    expect(await rows.folder(foreign.parent.id)).not.toBeNull();
    expect(await rows.version(foreign.live.versions[0].id)).not.toBeNull();
    expect(s3.send).not.toHaveBeenCalled();
  });

  it('is a no-op on an empty trash', async () => {
    const { organization, user } = await createOrgWithUser();
    const live = await createDocumentWithFiles(organization.id, user.id);

    await expect(
      emptyTrash.execute({ organizationId: organization.id, userId: user.id }),
    ).resolves.toEqual({ retained: [] });

    expect(await rows.document(live.document.id)).not.toBeNull();
    expect(s3.send).not.toHaveBeenCalled();
  });

  it('a member restricted to one department only purges what they could see', async () => {
    const { organization, user } = await createOrgWithUser();
    const [sales, legal] = await Promise.all([
      createDepartment(organization.id, 'Vendas'),
      createDepartment(organization.id, 'Jurídico'),
    ]);
    const salesMember = await addMember(organization.id, [sales.id]);
    const deletedAt = new Date();

    const open = await createDocumentWithFiles(organization.id, user.id, {
      deletedAt,
    });
    const salesDoc = await createDocumentWithFiles(organization.id, user.id, {
      deletedAt,
    });
    await createDocumentDepartment({
      data: { documentId: salesDoc.document.id, departmentId: sales.id },
    });
    const legalDoc = await createDocumentWithFiles(organization.id, user.id, {
      deletedAt,
    });
    await createDocumentDepartment({
      data: { documentId: legalDoc.document.id, departmentId: legal.id },
    });
    // A legal-only folder: its (unrestricted) document is hidden too
    const legalFolder = await createFolder(organization.id, user.id, {
      deletedAt,
    });
    await createDocumentFolderDepartment({
      data: { documentFolderId: legalFolder.id, departmentId: legal.id },
    });
    const inLegalFolder = await createDocumentWithFiles(
      organization.id,
      user.id,
      { deletedAt, folderId: legalFolder.id },
    );

    await emptyTrash.execute({
      organizationId: organization.id,
      userId: salesMember.user.id,
    });

    expect(await rows.document(open.document.id)).toBeNull();
    expect(await rows.document(salesDoc.document.id)).toBeNull();
    expect(await rows.document(legalDoc.document.id)).not.toBeNull();
    expect(await rows.folder(legalFolder.id)).not.toBeNull();
    expect(await rows.document(inLegalFolder.document.id)).not.toBeNull();
    expect(deletedKeys().sort()).toEqual(
      [open.files[0].key, salesDoc.files[0].key].sort(),
    );
  });

  it('no longer fails on documents sent for signature: those are purged but kept, everything else is deleted', async () => {
    // Before: the RESTRICT FK from signature_requests rolled the whole
    // empty-trash back, so one signed document blocked it for the org.
    const { organization, user } = await createOrgWithUser();
    const t = await createTrashFixture(organization.id, user.id);
    const signedLoose = await createDocumentWithFiles(
      organization.id,
      user.id,
      { deletedAt: new Date() },
    );
    const signedInChild = await createDocumentWithFiles(
      organization.id,
      user.id,
      { deletedAt: new Date(), folderId: t.child.id },
    );
    for (const signed of [signedLoose, signedInChild]) {
      await createSignatureRequest({
        data: {
          organizationId: organization.id,
          documentId: signed.document.id,
          documentVersionId: signed.versions[0].id,
          requestedByUserId: user.id,
        },
      });
    }

    const result = await emptyTrash.execute({
      organizationId: organization.id,
      userId: user.id,
    });

    expect(result.retained.map((r) => r.id).sort()).toEqual(
      [signedLoose.document.id, signedInChild.document.id].sort(),
    );
    // The rest went exactly as without them
    for (const d of [t.loose, t.inParent, t.inChild])
      expect(await rows.document(d.document.id)).toBeNull();
    expect(await rows.folder(t.parent.id)).toBeNull();
    expect(await rows.folder(t.child.id)).toBeNull();
    expect(await rows.version(t.live.versions[0].id)).toBeNull();
    // The signed ones are kept (no folder left to sit in) with their files
    for (const signed of [signedLoose, signedInChild]) {
      const kept = await rows.document(signed.document.id);
      expect(kept!.purgedAt).not.toBeNull();
      expect(kept!.purgedByUserId).toBe(user.id);
      expect(kept!.folderId).toBeNull();
      expect(await rows.file(signed.files[0].id)).not.toBeNull();
      expect(deletedKeys()).not.toContain(signed.files[0].key);
    }
    expect(deletedKeys()).toHaveLength(
      t.loose.files.length +
        t.inParent.files.length +
        t.inChild.files.length +
        1,
    );

    // The trash is now empty, and emptying it again is a no-op
    await expect(
      emptyTrash.execute({ organizationId: organization.id, userId: user.id }),
    ).resolves.toEqual({ retained: [] });
  });
});
