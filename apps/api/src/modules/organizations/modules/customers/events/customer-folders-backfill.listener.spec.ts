import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { createOrganizationWithCustomerProduct } from '../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createDocumentFolder } from '../../../../../../tests/factories/documentFolder.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';
import { createServiceFlow } from '../../../../../../tests/factories/service-flow.factory';
import { createCustomerServiceFlow } from '../../../../../../tests/factories/customer-service-flow.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import Customer from '../../../../../database/models/customer.model';
import CustomerDocument from '../../../../../database/models/customer-document.model';
import CustomerServiceFlow from '../../../../../database/models/customer-service-flow.model';
import CustomerSettings from '../../../../../database/models/customer-settings.model';
import Document from '../../../../../database/models/document.model';
import DocumentFolder from '../../../../../database/models/document-folder.model';
import { CreateFolderUseCase } from '../../documents/useCases/folders/create-folder.useCase';
import { RecalculateFolderDepartmentsPublisher } from '../../documents/events/recalculate-folder-departments.publisher';
import { UniqueFolderCreatorService } from '../services/unique-folder-creator.service';
import { ApplyFolderTemplateUseCase } from '../useCases/folders/apply-folder-template.useCase';
import { EnsureCustomerFolderUseCase } from '../useCases/folders/ensure-customer-folder.useCase';
import { EnsureServiceFlowFolderUseCase } from '../useCases/folders/ensure-service-flow-folder.useCase';
import { CustomerFoldersBackfillListener } from './customer-folders-backfill.listener';

describe('CustomerFoldersBackfillListener', () => {
  let module: TestingModule;
  let listener: CustomerFoldersBackfillListener;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CustomerFoldersBackfillListener,
        EnsureCustomerFolderUseCase,
        EnsureServiceFlowFolderUseCase,
        UniqueFolderCreatorService,
        ApplyFolderTemplateUseCase,
        CreateFolderUseCase,
        RecalculateFolderDepartmentsPublisher,
      ],
    }).compile();
    listener = module.get(CustomerFoldersBackfillListener);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await module.close();
  });

  const setup = async ({ enabled = true } = {}) => {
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
    const serviceFlow = await createServiceFlow({
      data: {
        organizationId: organization.id,
        name: 'Inventário',
        createdByMemberId: member.id,
      },
    });
    const addCustomer = (name: string) =>
      createCustomer({
        data: {
          organizationId: organization.id,
          name,
          createdByMemberId: member.id,
        },
      });
    const addService = (customerId: string, name: string) =>
      createCustomerServiceFlow({
        data: { customerId, serviceFlowId: serviceFlow.id, name },
      });
    const message = {
      organizationId: organization.id,
      requestedByUserId: user.id,
    };
    return {
      serviceFlow,
      organization,
      user,
      member,
      parent,
      addCustomer,
      addService,
      message,
    };
  };

  it('creates folders for existing clients and their services', async () => {
    const { user, parent, addCustomer, addService, message } = await setup();
    const maria = await addCustomer('Maria Souza');
    const joao = await addCustomer('João Lima');
    const service = await addService(maria.id, 'Inventário 2026');

    await listener.execute(message);

    const mariaFolderId = (await Customer.findByPk(maria.id))?.folderId;
    const joaoFolderId = (await Customer.findByPk(joao.id))?.folderId;
    expect(mariaFolderId).toBeTruthy();
    expect(joaoFolderId).toBeTruthy();
    expect(await DocumentFolder.findByPk(mariaFolderId!)).toMatchObject({
      parentFolderId: parent.id,
      name: 'Maria Souza',
      createdByUserId: user.id,
    });
    const serviceFolderId = (await CustomerServiceFlow.findByPk(service.id))
      ?.folderId;
    expect(await DocumentFolder.findByPk(serviceFolderId!)).toMatchObject({
      parentFolderId: mariaFolderId,
      name: 'Inventário 2026',
    });
  });

  it('skips clients that already have a folder', async () => {
    const { organization, user, addCustomer, message } = await setup();
    const maria = await addCustomer('Maria Souza');
    const existing = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        name: 'Pasta antiga',
      },
    });
    await maria.update({ folderId: existing.id });

    await listener.execute(message);

    expect((await Customer.findByPk(maria.id))?.folderId).toBe(existing.id);
    expect(
      await DocumentFolder.count({
        where: { organizationId: organization.id, name: 'Maria Souza' },
      }),
    ).toBe(0);
  });

  it('does nothing when the option was turned off before delivery', async () => {
    const { organization, addCustomer, message } = await setup({
      enabled: false,
    });
    const maria = await addCustomer('Maria Souza');

    await listener.execute(message);

    expect((await Customer.findByPk(maria.id))?.folderId).toBeNull();
    expect(
      await DocumentFolder.count({
        where: { organizationId: organization.id, name: 'Maria Souza' },
      }),
    ).toBe(0);
  });

  it('does not move or link existing documents', async () => {
    const { organization, user, member, addCustomer, message } = await setup();
    const maria = await addCustomer('Maria Souza');
    const otherFolder = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        name: 'Contratos',
      },
    });
    const document = await createDocument({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        folderId: otherFolder.id,
      },
    });
    await CustomerDocument.create({
      customerId: maria.id,
      documentId: document.id,
      linkedByMemberId: member.id,
    });

    await listener.execute(message);

    expect((await Document.findByPk(document.id))?.folderId).toBe(
      otherFolder.id,
    );
    expect(
      await CustomerDocument.count({ where: { customerId: maria.id } }),
    ).toBe(1);
  });

  it('ignores deleted clients and deleted services', async () => {
    const { addCustomer, addService, message } = await setup();
    const maria = await addCustomer('Maria Souza');
    const gone = await addCustomer('Removido');
    await gone.update({ deletedAt: new Date() });
    const deletedService = await addService(maria.id, 'Serviço removido');
    await deletedService.update({ deletedAt: new Date() });

    await listener.execute(message);

    expect((await Customer.findByPk(maria.id))?.folderId).toBeTruthy();
    expect(
      (await Customer.scope('withDeleted').findByPk(gone.id))?.folderId,
    ).toBeNull();
    expect(
      (
        await CustomerServiceFlow.scope('withDeleted').findByPk(
          deletedService.id,
        )
      )?.folderId,
    ).toBeNull();
  });

  it('one failing client does not stop the others', async () => {
    const { addCustomer, message } = await setup();
    const a = await addCustomer('Cliente A');
    const b = await addCustomer('Cliente B');
    const c = await addCustomer('Cliente C');

    const ensure = module.get(EnsureCustomerFolderUseCase);
    const original = ensure.execute.bind(ensure);
    jest.spyOn(ensure, 'execute').mockImplementation((params, tx) => {
      if (params.customerId === b.id) throw new Error('boom');
      return original(params, tx);
    });

    await expect(listener.execute(message)).resolves.toBeUndefined();

    expect((await Customer.findByPk(a.id))?.folderId).toBeTruthy();
    expect((await Customer.findByPk(b.id))?.folderId).toBeNull();
    expect((await Customer.findByPk(c.id))?.folderId).toBeTruthy();
  });

  it('pages through more clients than one batch', async () => {
    const { organization, member, message } = await setup();
    const total = 205;
    await Customer.bulkCreate(
      Array.from({ length: total }, (_, i) => ({
        organizationId: organization.id,
        name: `Cliente ${String(i).padStart(3, '0')}`,
        createdByMemberId: member.id,
      })) as never,
    );

    await listener.execute(message);

    expect(
      await Customer.count({
        where: { organizationId: organization.id, folderId: null },
      }),
    ).toBe(0);
  }, 120000);

  describe('applyTemplates', () => {
    const names = async (parentFolderId: string) =>
      (await DocumentFolder.findAll({ where: { parentFolderId } }))
        .map((f) => f.name)
        .sort();

    const prepare = async () => {
      const ctx = await setup();
      const maria = await ctx.addCustomer('Maria Souza');
      const service = await ctx.addService(maria.id, 'Inventário 2026');
      // Folders exist before the templates do
      await listener.execute(ctx.message);
      await CustomerSettings.update(
        { clientFolderTemplate: ['Fiscal', 'Contábil'] },
        { where: { organizationId: ctx.organization.id } },
      );
      await ctx.serviceFlow.update({ folderTemplate: ['Petições'] });
      const clientFolderId = (await Customer.findByPk(maria.id))!.folderId!;
      const serviceFolderId = (await CustomerServiceFlow.findByPk(service.id))!
        .folderId!;
      return { ...ctx, clientFolderId, serviceFolderId };
    };

    it('adds the missing template folders to existing client and service folders, idempotently', async () => {
      const { message, clientFolderId, serviceFolderId, user } =
        await prepare();
      const withTemplates = { ...message, applyTemplates: true };

      await listener.execute(withTemplates);
      await listener.execute(withTemplates);

      expect(await names(clientFolderId)).toEqual([
        'Contábil',
        'Fiscal',
        'Inventário 2026',
      ]);
      expect(await names(serviceFolderId)).toEqual(['Petições']);
      const fiscal = await DocumentFolder.findOne({
        where: { parentFolderId: clientFolderId, name: 'Fiscal' },
      });
      expect(fiscal?.createdByUserId).toBe(user.id);
    });

    it('does not apply templates when the flag is absent', async () => {
      const { message, clientFolderId, serviceFolderId } = await prepare();

      await listener.execute(message);

      expect(await names(clientFolderId)).toEqual(['Inventário 2026']);
      expect(await names(serviceFolderId)).toEqual([]);
    });

    it('skips a trashed client folder without failing', async () => {
      const { message, clientFolderId } = await prepare();
      await DocumentFolder.update(
        { deletedAt: new Date() },
        { where: { id: clientFolderId } },
      );

      await expect(
        listener.execute({ ...message, applyTemplates: true }),
      ).resolves.toBeUndefined();

      const children = await DocumentFolder.scope('withDeleted').findAll({
        where: { parentFolderId: clientFolderId },
      });
      expect(children.map((f) => f.name)).toEqual(['Inventário 2026']);
    });
  });
});
