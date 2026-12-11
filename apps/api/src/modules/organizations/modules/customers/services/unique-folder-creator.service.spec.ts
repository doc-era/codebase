import { HttpStatus } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createDocumentFolder } from '../../../../../../tests/factories/documentFolder.factory';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { CreateFolderUseCase } from '../../documents/useCases/folders/create-folder.useCase';
import { UniqueFolderCreatorService } from './unique-folder-creator.service';

describe('UniqueFolderCreatorService name conflicts', () => {
  let module: TestingModule;
  let service: UniqueFolderCreatorService;
  let sequelize: Sequelize;
  const createFolder = { execute: jest.fn() };

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        UniqueFolderCreatorService,
        { provide: CreateFolderUseCase, useValue: createFolder },
      ],
    }).compile();
    service = module.get(UniqueFolderCreatorService);
    sequelize = module.get(Sequelize);
  });
  afterAll(async () => {
    await module.close();
  });
  beforeEach(() => createFolder.execute.mockReset());

  const run = async (): Promise<{ id?: string; error?: unknown }> => {
    const organization = await createOrganization({});
    const user = await createUser({});
    const parent = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        name: 'Pai',
      },
    });
    try {
      return {
        id: await sequelize.transaction((transaction) =>
          service.create(
            {
              organizationId: organization.id,
              parentFolderId: parent.id,
              baseName: 'Cliente',
              creator: { userId: null } as any,
            },
            transaction,
          ),
        ),
      };
    } catch (error) {
      return { error };
    }
  };

  it('retries with the next suffix when the folder name conflicts', async () => {
    createFolder.execute
      .mockRejectedValueOnce(
        new AppException(HttpStatus.CONFLICT, 'errors.folders.nameConflict'),
      )
      .mockResolvedValueOnce({ id: 'folder-2' });

    const result = await run();

    expect(result.id).toBe('folder-2');
    expect(createFolder.execute).toHaveBeenCalledTimes(2);
  });

  it('does not retry a 409 that is not a name conflict', async () => {
    const other = new AppException(
      HttpStatus.CONFLICT,
      'errors.folders.usedAsCustomerFolder',
    );
    createFolder.execute.mockRejectedValue(other);

    const result = await run();

    expect(result.error).toBe(other);
    expect(createFolder.execute).toHaveBeenCalledTimes(1);
  });
});
