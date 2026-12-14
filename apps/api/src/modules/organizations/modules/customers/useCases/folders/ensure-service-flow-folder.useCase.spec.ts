import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { createCustomer } from '../../../../../../../tests/factories/customer.factory';
import { createServiceFlow } from '../../../../../../../tests/factories/service-flow.factory';
import { createCustomerServiceFlow } from '../../../../../../../tests/factories/customer-service-flow.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import Customer from '../../../../../../database/models/customer.model';
import CustomerServiceFlow from '../../../../../../database/models/customer-service-flow.model';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import { CreateFolderUseCase } from '../../../documents/useCases/folders/create-folder.useCase';
import { RecalculateFolderDepartmentsPublisher } from '../../../documents/events/recalculate-folder-departments.publisher';
import { UniqueFolderCreatorService } from '../../services/unique-folder-creator.service';
import { ApplyFolderTemplateUseCase } from './apply-folder-template.useCase';
import { EnsureCustomerFolderUseCase } from './ensure-customer-folder.useCase';
import { EnsureServiceFlowFolderUseCase } from './ensure-service-flow-folder.useCase';

describe('EnsureServiceFlowFolderUseCase', () => {
  let module: TestingModule;
  let useCase: EnsureServiceFlowFolderUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        EnsureServiceFlowFolderUseCase,
        EnsureCustomerFolderUseCase,
        UniqueFolderCreatorService,
        ApplyFolderTemplateUseCase,
        CreateFolderUseCase,
        RecalculateFolderDepartmentsPublisher,
      ],
    }).compile();
    useCase = module.get(EnsureServiceFlowFolderUseCase);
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
    const customer = await createCustomer({
      data: {
        organizationId: organization.id,
        name: 'Maria Souza',
        createdByMemberId: member.id,
      },
    });
    const serviceFlow = await createServiceFlow({
      data: {
        organizationId: organization.id,
        name: 'Inventário',
        createdByMemberId: member.id,
      },
    });
    const addService = (name: string) =>
      createCustomerServiceFlow({
        data: { customerId: customer.id, serviceFlowId: serviceFlow.id, name },
      });
    const flow = await addService('Inventário 2026');
    return {
      organization,
      user,
      parent,
      customer,
      flow,
      addService,
      serviceFlow,
    };
  };

  const paramsFor = (
    organizationId: string,
    userId: string,
    customerServiceFlowId: string,
  ) => ({ organizationId, userId, customerServiceFlowId });

  it('creates the client folder then the service folder inside it', async () => {
    const { organization, user, parent, customer, flow } = await setup();

    const folderId = await useCase.execute(
      paramsFor(organization.id, user.id, flow.id),
    );

    const clientFolderId = (await Customer.findByPk(customer.id))?.folderId;
    expect(clientFolderId).toBeTruthy();
    const clientFolder = await DocumentFolder.findByPk(clientFolderId!);
    expect(clientFolder).toMatchObject({
      parentFolderId: parent.id,
      name: 'Maria Souza',
    });
    const serviceFolder = await DocumentFolder.findByPk(folderId!);
    expect(serviceFolder).toMatchObject({
      organizationId: organization.id,
      parentFolderId: clientFolderId,
      name: 'Inventário 2026',
      createdByUserId: user.id,
    });
    expect((await CustomerServiceFlow.findByPk(flow.id))?.folderId).toBe(
      folderId,
    );
  });

  it('is idempotent', async () => {
    const { organization, user, flow } = await setup();
    const params = paramsFor(organization.id, user.id, flow.id);

    const first = await useCase.execute(params);
    const second = await useCase.execute(params);

    expect(second).toBe(first);
    expect(
      await DocumentFolder.scope('withDeleted').count({
        where: { organizationId: organization.id },
      }),
    ).toBe(3); // parent, client, service
  });

  it('two services with the same name get "<name>" and "<name> (2)"', async () => {
    const { organization, user, flow, addService } = await setup();
    const twin = await addService('Inventário 2026');

    const firstId = await useCase.execute(
      paramsFor(organization.id, user.id, flow.id),
    );
    const secondId = await useCase.execute(
      paramsFor(organization.id, user.id, twin.id),
    );

    expect((await DocumentFolder.findByPk(firstId!))?.name).toBe(
      'Inventário 2026',
    );
    expect((await DocumentFolder.findByPk(secondId!))?.name).toBe(
      'Inventário 2026 (2)',
    );
  });

  it('returns null when off', async () => {
    const { organization, user, customer, flow } = await setup({
      enabled: false,
    });

    expect(
      await useCase.execute(paramsFor(organization.id, user.id, flow.id)),
    ).toBeNull();
    expect((await Customer.findByPk(customer.id))?.folderId).toBeNull();
    expect((await CustomerServiceFlow.findByPk(flow.id))?.folderId).toBeNull();
  });

  it('keeps a trashed service folder instead of creating a new one', async () => {
    const { organization, user, flow } = await setup();
    const params = paramsFor(organization.id, user.id, flow.id);
    const folderId = await useCase.execute(params);
    await DocumentFolder.update(
      { deletedAt: new Date() },
      { where: { id: folderId! } },
    );

    expect(await useCase.execute(params)).toBe(folderId);
  });

  it('returns null while the client folder is in the trash', async () => {
    const { organization, user, customer, flow, addService } = await setup();
    await useCase.execute(paramsFor(organization.id, user.id, flow.id));
    const clientFolderId = (await Customer.findByPk(customer.id))!.folderId;
    await DocumentFolder.update(
      { deletedAt: new Date() },
      { where: { id: clientFolderId! } },
    );
    const another = await addService('Outro serviço');

    expect(
      await useCase.execute(paramsFor(organization.id, user.id, another.id)),
    ).toBeNull();
    expect(
      (await CustomerServiceFlow.findByPk(another.id))?.folderId,
    ).toBeNull();
  });

  it('rejects a service flow from another organization', async () => {
    const { organization, user } = await setup();
    const other = await setup();

    await expect(
      useCase.execute(paramsFor(organization.id, user.id, other.flow.id)),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.customers.serviceFlows.customerServiceNotFound',
    });
    expect(
      (await CustomerServiceFlow.findByPk(other.flow.id))?.folderId,
    ).toBeNull();
  });

  describe('folder template', () => {
    const live = (parentFolderId: string) =>
      DocumentFolder.findAll({
        where: { parentFolderId },
        order: [['createdAt', 'ASC']],
      });

    it('creates the serviço template inside the new service folder, and the client template inside the client folder', async () => {
      const { organization, user, customer, flow, serviceFlow } = await setup();
      await serviceFlow.update({ folderTemplate: ['Petições', 'Provas'] });
      await CustomerSettings.update(
        { clientFolderTemplate: ['Fiscal'] },
        { where: { organizationId: organization.id } },
      );

      const folderId = await useCase.execute(
        paramsFor(organization.id, user.id, flow.id),
      );

      expect((await live(folderId!)).map((f) => f.name)).toEqual([
        'Petições',
        'Provas',
      ]);
      const clientFolderId = (await Customer.findByPk(customer.id))?.folderId;
      expect((await live(clientFolderId!)).map((f) => f.name).sort()).toEqual([
        'Fiscal',
        'Inventário 2026',
      ]);
    });

    it('does not apply the template to an existing service folder', async () => {
      const { organization, user, flow, serviceFlow } = await setup();
      const folderId = await useCase.execute(
        paramsFor(organization.id, user.id, flow.id),
      );
      await serviceFlow.update({ folderTemplate: ['Petições'] });

      expect(
        await useCase.execute(paramsFor(organization.id, user.id, flow.id)),
      ).toBe(folderId);

      expect(await live(folderId!)).toEqual([]);
    });

    it('creates nothing when client folders are off', async () => {
      const { organization, user, flow, serviceFlow, parent } = await setup({
        enabled: false,
      });
      await serviceFlow.update({ folderTemplate: ['Petições'] });

      expect(
        await useCase.execute(paramsFor(organization.id, user.id, flow.id)),
      ).toBeNull();

      expect(await live(parent.id)).toEqual([]);
    });
  });
});
