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
    ).resolves.toBeUndefined();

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

  it('one document sent for signature makes the whole empty-trash fail without deleting anything', async () => {
    // Current behaviour, pinned so it stays all-or-nothing: the RESTRICT FK
    // from signature_requests rolls the whole transaction back. (Whether
    // the rest should still be purged is a product decision.)
    const { organization, user } = await createOrgWithUser();
    const deletedAt = new Date();
    const plain = await createDocumentWithFiles(organization.id, user.id, {
      deletedAt,
    });
    const signed = await createDocumentWithFiles(organization.id, user.id, {
      deletedAt,
    });
    const request = await createSignatureRequest({
      data: {
        organizationId: organization.id,
        documentId: signed.document.id,
        documentVersionId: signed.versions[0].id,
        requestedByUserId: user.id,
      },
    });

    await expect(
      emptyTrash.execute({ organizationId: organization.id, userId: user.id }),
    ).rejects.toThrow();

    expect(await rows.document(plain.document.id)).not.toBeNull();
    expect(await rows.file(plain.files[0].id)).not.toBeNull();
    expect(await rows.document(signed.document.id)).not.toBeNull();
    expect(s3.send).not.toHaveBeenCalled();

    await request.destroy();
  });
});
