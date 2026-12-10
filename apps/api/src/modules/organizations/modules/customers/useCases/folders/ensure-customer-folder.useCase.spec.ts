import { TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { createCustomer } from '../../../../../../../tests/factories/customer.factory';
import { createCustomerAccount } from '../../../../../../../tests/factories/customerAccount.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import Customer from '../../../../../../database/models/customer.model';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import { CreateFolderUseCase } from '../../../documents/useCases/folders/create-folder.useCase';
import { RecalculateFolderDepartmentsPublisher } from '../../../documents/events/recalculate-folder-departments.publisher';
import { UniqueFolderCreatorService } from '../../services/unique-folder-creator.service';
import { ApplyFolderTemplateUseCase } from './apply-folder-template.useCase';
import { EnsureCustomerFolderUseCase } from './ensure-customer-folder.useCase';

describe('EnsureCustomerFolderUseCase', () => {
  let module: TestingModule;
  let useCase: EnsureCustomerFolderUseCase;
  let createFolderUseCase: CreateFolderUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        EnsureCustomerFolderUseCase,
        UniqueFolderCreatorService,
        ApplyFolderTemplateUseCase,
        CreateFolderUseCase,
        RecalculateFolderDepartmentsPublisher,
      ],
    }).compile();
    useCase = module.get(EnsureCustomerFolderUseCase);
    createFolderUseCase = module.get(CreateFolderUseCase);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await module.close();
  });

  const setup = async ({
    enabled = true,
    customerName = 'Maria Souza',
    document = null as string | null,
  } = {}) => {
    const organization = await createOrganizationWithCustomerProduct({
      data: { name: generateUniqueOrgName() },
    });
    const user = await createUser({
      data: { email: generateUniqueEmail('user') },
    });
    const member = await createOrganizationMember({
      data: { organizationId: organization.id, userId: user.id },
    });
    const parent = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        name: 'Clientes',
      },
    });
    await CustomerSettings.create({
      organizationId: organization.id,
      clientFoldersEnabled: enabled,
      clientFoldersParentFolderId: parent.id,
    });
    const customer = await createCustomer({
      data: {
        organizationId: organization.id,
        name: customerName,
        document,
        createdByMemberId: member.id,
      },
    });
    const params = {
      organizationId: organization.id,
      customerId: customer.id,
      creator: { userId: user.id },
    };
    return { organization, user, member, parent, customer, params };
  };

  const childrenOf = (parentFolderId: string) =>
    DocumentFolder.scope('withDeleted').findAll({
      where: { parentFolderId },
      order: [['createdAt', 'ASC']],
    });

  it('returns null when settings are off', async () => {
    const { params, parent, customer } = await setup({ enabled: false });

    expect(await useCase.execute(params)).toBeNull();

    expect(await childrenOf(parent.id)).toEqual([]);
    expect((await Customer.findByPk(customer.id))?.folderId).toBeNull();
  });

  it('returns null when there is no settings row', async () => {
    const { params, organization } = await setup();
    await CustomerSettings.destroy({
      where: { organizationId: organization.id },
    });

    expect(await useCase.execute(params)).toBeNull();
  });

  it('returns null when enabled without a parent folder', async () => {
    const { params, organization, customer } = await setup();
    await CustomerSettings.update(
      { clientFoldersParentFolderId: null },
      { where: { organizationId: organization.id } },
    );

    expect(await useCase.execute(params)).toBeNull();
    expect((await Customer.findByPk(customer.id))?.folderId).toBeNull();
  });

  it('fails when the configured parent folder is in the trash', async () => {
    const { params, parent, customer } = await setup();
    await parent.update({ deletedAt: new Date() });

    await expect(useCase.execute(params)).rejects.toThrow(
      new NotFoundException(
        'A pasta de clientes configurada não existe mais. Revise em Configurações > Cadastros.',
      ),
    );
    expect(await childrenOf(parent.id)).toEqual([]);
    expect((await Customer.findByPk(customer.id))?.folderId).toBeNull();
  });

  it('creates the folder under the parent and stores folderId', async () => {
    const { params, parent, customer, user } = await setup({
      document: '123.456.789-00',
    });

    const folderId = await useCase.execute(params);

    const folder = await DocumentFolder.findByPk(folderId!);
    expect(folder).toMatchObject({
      organizationId: params.organizationId,
      parentFolderId: parent.id,
      name: 'Maria Souza (123.456.789-00)',
      createdByUserId: user.id,
    });
    expect((await Customer.findByPk(customer.id))?.folderId).toBe(folderId);
  });

  it('is idempotent', async () => {
    const { params, parent } = await setup();

    const first = await useCase.execute(params);
    const second = await useCase.execute(params);

    expect(second).toBe(first);
    expect(await childrenOf(parent.id)).toHaveLength(1);
  });

  it('uses "<name> (2)" when a live sibling has the name', async () => {
    const { params, parent, user } = await setup();
    await createDocumentFolder({
      data: {
        organizationId: params.organizationId,
        parentFolderId: parent.id,
        createdByUserId: user.id,
        name: 'Maria Souza',
      },
    });

    const folderId = await useCase.execute(params);

    expect((await DocumentFolder.findByPk(folderId!))?.name).toBe(
      'Maria Souza (2)',
    );
  });

  it('a trashed sibling with the same name forces a suffix', async () => {
    const { params, parent, user } = await setup();
    await createDocumentFolder({
      data: {
        organizationId: params.organizationId,
        parentFolderId: parent.id,
        createdByUserId: user.id,
        name: 'Maria Souza',
        deletedAt: new Date(),
      },
    });

    const folderId = await useCase.execute(params);

    expect((await DocumentFolder.findByPk(folderId!))?.name).toBe(
      'Maria Souza (2)',
    );
  });

  it('keeps a trashed client folder instead of creating a new one', async () => {
    const { params, parent } = await setup();
    const folderId = await useCase.execute(params);
    await DocumentFolder.update(
      { deletedAt: new Date() },
      { where: { id: folderId! } },
    );

    expect(await useCase.execute(params)).toBe(folderId);
    expect(await childrenOf(parent.id)).toHaveLength(1);
  });

  it('creates a new folder when folderId is null after a purge', async () => {
    const { params, parent, customer } = await setup();
    const folderId = await useCase.execute(params);
    // A purge hard-deletes the folder; the FK sets the customer's folder_id to null
    await Customer.update({ folderId: null }, { where: { id: customer.id } });
    await DocumentFolder.scope('withDeleted').destroy({
      where: { id: folderId! },
    });

    const newId = await useCase.execute(params);

    expect(newId).not.toBe(folderId);
    expect((await DocumentFolder.findByPk(newId!))?.name).toBe('Maria Souza');
    expect((await childrenOf(parent.id)).map((f) => f.id)).toEqual([newId]);
    expect((await Customer.findByPk(customer.id))?.folderId).toBe(newId);
  });

  it('retries with the next suffix when a concurrent request takes the name', async () => {
    const { params, parent, user } = await setup();
    const realExecute = createFolderUseCase.execute.bind(createFolderUseCase);
    const spy = jest
      .spyOn(createFolderUseCase, 'execute')
      .mockImplementationOnce(async (folderParams, transaction) => {
        // Another request commits a folder with the same name first
        await createDocumentFolder({
          data: {
            organizationId: params.organizationId,
            parentFolderId: parent.id,
            createdByUserId: user.id,
            name: folderParams.name,
          },
        });
        return realExecute(folderParams, transaction);
      });

    const folderId = await useCase.execute(params);

    expect(spy).toHaveBeenCalledTimes(2);
    expect((await DocumentFolder.findByPk(folderId!))?.name).toBe(
      'Maria Souza (2)',
    );
    expect((await childrenOf(parent.id)).map((f) => f.name).sort()).toEqual([
      'Maria Souza',
      'Maria Souza (2)',
    ]);
  });

  it('rethrows errors that are not name clashes', async () => {
    const { params, customer } = await setup();
    jest
      .spyOn(createFolderUseCase, 'execute')
      .mockRejectedValueOnce(new Error('boom'));

    await expect(useCase.execute(params)).rejects.toThrow('boom');
    expect((await Customer.findByPk(customer.id))?.folderId).toBeNull();
  });

  it('gives a 255-character client name a folder name within 255 characters', async () => {
    const longName = 'a'.repeat(255);
    const { params } = await setup({
      customerName: longName,
      document: '12.345.678/0001-90',
    });

    const folderId = await useCase.execute(params);

    const folder = await DocumentFolder.findByPk(folderId!);
    expect(folder?.name).toBe(longName);
  });

  it('rejects a customer from another organization', async () => {
    const { params } = await setup();
    const other = await setup();

    await expect(
      useCase.execute({ ...params, customerId: other.customer.id }),
    ).rejects.toThrow(NotFoundException);
    expect(await childrenOf(other.parent.id)).toEqual([]);
  });

  describe('folder template', () => {
    const setTemplate = (organizationId: string, template: string[]) =>
      CustomerSettings.update(
        { clientFolderTemplate: template },
        { where: { organizationId } },
      );

    it('creates the template folders inside a newly created client folder', async () => {
      const { params, organization, user } = await setup();
      await setTemplate(organization.id, ['Fiscal', 'Contábil']);

      const folderId = await useCase.execute(params);

      const children = await childrenOf(folderId!);
      expect(children.map((c) => c.name)).toEqual(['Fiscal', 'Contábil']);
      expect(children.every((c) => c.createdByUserId === user.id)).toBe(true);
    });

    it('attributes the client folder and its template folders to a portal account', async () => {
      const { params, organization, customer } = await setup();
      await setTemplate(organization.id, ['Fiscal']);
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
      });

      const folderId = await useCase.execute({
        ...params,
        creator: { customerAccountId: account.id },
      });

      const folders = [
        (await DocumentFolder.findByPk(folderId!))!,
        ...(await childrenOf(folderId!)),
      ];
      expect(folders.map((f) => f.name)).toEqual(['Maria Souza', 'Fiscal']);
      for (const f of folders) {
        expect(f.createdByUserId).toBeNull();
        expect(f.createdByCustomerAccountId).toBe(account.id);
      }
    });

    it('does not apply the template to an existing client folder', async () => {
      const { params, organization } = await setup();
      const folderId = await useCase.execute(params); // no template yet
      await setTemplate(organization.id, ['Fiscal']);

      expect(await useCase.execute(params)).toBe(folderId);

      expect(await childrenOf(folderId!)).toEqual([]);
    });

    it('keeps a template folder deleted after the first creation', async () => {
      const { params, organization } = await setup();
      await setTemplate(organization.id, ['Fiscal']);
      const folderId = await useCase.execute(params);
      await DocumentFolder.destroy({ where: { parentFolderId: folderId } });

      await useCase.execute(params);

      expect(
        await DocumentFolder.count({ where: { parentFolderId: folderId } }),
      ).toBe(0);
    });

    it('creates nothing when client folders are off', async () => {
      const { params, organization, parent } = await setup({ enabled: false });
      await setTemplate(organization.id, ['Fiscal']);

      expect(await useCase.execute(params)).toBeNull();

      expect(await childrenOf(parent.id)).toEqual([]);
    });
  });
});
