import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import {
  createFolder,
  createOrgWithUser,
} from '../../../../../../../tests/helpers/documents';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';
import { RecalculateFolderDepartmentsPublisher } from '../../events/recalculate-folder-departments.publisher';
import { CheckProductActiveUseCase } from '../../../products/useCases/check-product-active.useCase';
import { RestoreItemUseCase } from '../trash/restore-item.useCase';
import { CheckFolderAccessUseCase } from './check-folder-access.useCase';
import { CreateFolderUseCase } from './create-folder.useCase';
import { DeleteFolderUseCase } from './delete-folder.useCase';
import { MoveFolderUseCase } from './move-folder.useCase';
import { UpdateFolderUseCase } from './update-folder.useCase';

/**
 * Folder names are unique among the live folders of a parent
 * (document_folders_org_parent_name_unique). A trashed folder does not hold
 * on to its name, and a clash is a 409, not a raw unique violation (500).
 */
describe('Folder names in a parent folder', () => {
  let module: TestingModule;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CreateFolderUseCase,
        UpdateFolderUseCase,
        MoveFolderUseCase,
        DeleteFolderUseCase,
        CheckProductActiveUseCase,
        RestoreItemUseCase,
        CheckFolderAccessUseCase,
        DeleteFileUseCase,
        RecalculateFolderDepartmentsPublisher,
      ],
    }).compile();
  });

  afterAll(async () => {
    await module.close();
  });

  const setup = async () => {
    const { organization, user, member } = await createOrgWithUser();
    const parent = await createFolder(organization.id, user.id);
    const name = `Contratos ${randomUUID()}`;
    const create = (folderName = name, parentFolderId = parent.id) =>
      module.get(CreateFolderUseCase).execute({
        organizationId: organization.id,
        creator: { userId: user.id },
        name: folderName,
        parentFolderId,
      });
    const trash = (folderId: string) =>
      module.get(DeleteFolderUseCase).execute({
        folderId,
        organizationId: organization.id,
        userId: user.id,
        memberId: member.id,
      });
    return { organization, user, parent, name, create, trash };
  };

  it('a trashed folder does not block creating a folder with its name', async () => {
    const { create, trash, name } = await setup();
    const first = await create();
    await trash(first.id);

    const second = await create();

    expect(second.name).toBe(name);
    expect(second.id).not.toBe(first.id);
  });

  it('creating a second live folder with the same name is a conflict', async () => {
    const { create } = await setup();
    await create();

    await expect(create()).rejects.toMatchObject({
      status: 409,
      code: 'errors.folders.nameConflict',
    });
  });

  it('renaming a folder to the name of a live sibling is a conflict', async () => {
    const { create, organization, user, name } = await setup();
    await create();
    const other = await create(`Outra ${randomUUID()}`);

    await expect(
      module.get(UpdateFolderUseCase).execute({
        folderId: other.id,
        organizationId: organization.id,
        userId: user.id,
        name,
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'errors.folders.nameConflict',
    });
  });

  it('moving a folder next to a live folder with the same name is a conflict', async () => {
    const { create, organization, user, name, parent } = await setup();
    await create();
    const elsewhere = await createFolder(organization.id, user.id);
    const mover = await create(name, elsewhere.id);

    await expect(
      module.get(MoveFolderUseCase).execute({
        folderId: mover.id,
        organizationId: organization.id,
        userId: user.id,
        targetParentFolderId: parent.id,
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'errors.folders.nameConflict',
    });
  });

  it('restoring a folder whose name was taken meanwhile is a conflict and changes nothing', async () => {
    const { create, trash, organization } = await setup();
    const first = await create();
    await trash(first.id);
    await create();

    await expect(
      module.get(RestoreItemUseCase).execute({
        organizationId: organization.id,
        itemType: 'folder',
        itemId: first.id,
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'errors.folders.nameConflict',
    });
    const stillTrashed = await DocumentFolder.unscoped().findByPk(first.id);
    expect(stillTrashed?.deletedAt).not.toBeNull();
  });
});
