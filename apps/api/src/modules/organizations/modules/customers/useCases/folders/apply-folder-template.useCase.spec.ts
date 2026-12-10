import { TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import { CreateFolderUseCase } from '../../../documents/useCases/folders/create-folder.useCase';
import { RecalculateFolderDepartmentsPublisher } from '../../../documents/events/recalculate-folder-departments.publisher';
import { ApplyFolderTemplateUseCase } from './apply-folder-template.useCase';

describe('ApplyFolderTemplateUseCase', () => {
  let module: TestingModule;
  let useCase: ApplyFolderTemplateUseCase;
  let sequelize: Sequelize;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        ApplyFolderTemplateUseCase,
        CreateFolderUseCase,
        RecalculateFolderDepartmentsPublisher,
      ],
    }).compile();
    useCase = module.get(ApplyFolderTemplateUseCase);
    sequelize = module.get(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  const setup = async () => {
    const organization = await createOrganizationWithCustomerProduct({
      data: { name: generateUniqueOrgName() },
    });
    const user = await createUser({
      data: { email: generateUniqueEmail('user') },
    });
    const parent = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        name: 'Cliente',
      },
    });
    const apply = (names: string[]) =>
      sequelize.transaction((transaction) =>
        useCase.execute(
          {
            organizationId: organization.id,
            parentFolderId: parent.id,
            names,
            creator: { userId: user.id },
          },
          transaction,
        ),
      );
    const live = async () =>
      (
        await DocumentFolder.findAll({
          where: { parentFolderId: parent.id },
          order: [['createdAt', 'ASC']],
        })
      ).map((f) => f.name);
    return { organization, user, parent, apply, live };
  };

  it('creates the folders in order and returns their ids', async () => {
    const { parent, user, apply, live } = await setup();

    const ids = await apply(['Fiscal', 'Contábil']);

    expect(await live()).toEqual(['Fiscal', 'Contábil']);
    expect(ids).toHaveLength(2);
    const first = await DocumentFolder.findByPk(ids[0]);
    expect(first).toMatchObject({
      name: 'Fiscal',
      parentFolderId: parent.id,
      createdByUserId: user.id,
    });
  });

  it('skips a name a live child already has (case-insensitive, trimmed)', async () => {
    const { organization, user, parent, apply, live } = await setup();
    await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        parentFolderId: parent.id,
        name: 'fiscal',
      },
    });

    const ids = await apply(['  Fiscal ', 'Contábil']);

    expect(ids).toHaveLength(1);
    expect((await live()).sort()).toEqual(['Contábil', 'fiscal']);
  });

  it('ignores a trashed child and leaves it untouched', async () => {
    const { organization, user, parent, apply } = await setup();
    const trashed = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        parentFolderId: parent.id,
        name: 'Fiscal',
        deletedAt: new Date(),
      },
    });

    const ids = await apply(['Fiscal']);

    expect(ids).toHaveLength(1);
    expect(ids[0]).not.toBe(trashed.id);
    const old = await DocumentFolder.scope('withDeleted').findByPk(trashed.id);
    expect(old?.deletedAt).not.toBeNull();
    const fresh = await DocumentFolder.findByPk(ids[0]);
    expect(fresh?.deletedAt).toBeNull();
  });

  it('creates nothing the second time', async () => {
    const { apply, live } = await setup();

    await apply(['Fiscal', 'Contábil']);
    const second = await apply(['Fiscal', 'Contábil']);

    expect(second).toEqual([]);
    expect(await live()).toEqual(['Fiscal', 'Contábil']);
  });
});
