import { TestingModule } from '@nestjs/testing';
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { AuditService } from '../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../audit/services/security-alert.service';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import { CustomerFoldersBackfillRequestedPublisher } from '../../events/customer-folders-backfill-requested.publisher';
import { GetCustomerSettingsUseCase } from './get-customer-settings.useCase';
import { UpdateCustomerSettingsUseCase } from './update-customer-settings.useCase';
import { UpdatePortalSettingsUseCase } from '../portal/update-portal-settings.useCase';

describe('UpdateCustomerSettingsUseCase', () => {
  let module: TestingModule;
  let useCase: UpdateCustomerSettingsUseCase;
  let getUseCase: GetCustomerSettingsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        UpdateCustomerSettingsUseCase,
        GetCustomerSettingsUseCase,
        UpdatePortalSettingsUseCase,
        CustomerFoldersBackfillRequestedPublisher,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();
    useCase = module.get(UpdateCustomerSettingsUseCase);
    getUseCase = module.get(GetCustomerSettingsUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  const publishedFor = (organizationId: string) =>
    (module.get(AmqpConnection).publish as jest.Mock).mock.calls.filter(
      ([, routingKey, message]) =>
        routingKey === 'customer.folders.backfill_requested' &&
        message.organizationId === organizationId,
    );

  const setup = async () => {
    const organization = await createOrganizationWithCustomerProduct({
      data: { name: generateUniqueOrgName() },
    });
    const user = await createUser({
      data: { email: generateUniqueEmail('user') },
    });
    await createOrganizationMember({
      data: { organizationId: organization.id, userId: user.id },
    });
    const folder = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        name: 'Clientes',
      },
    });
    return { organization, user, folder };
  };

  it('returns disabled settings when there is no row', async () => {
    const { organization } = await setup();
    expect(
      await getUseCase.execute({ organizationId: organization.id }),
    ).toEqual({
      clientFoldersEnabled: false,
      clientFoldersParentFolder: null,
      portalEnabled: false,
      clientFolderTemplate: [],
    });
  });

  it('enables with a live parent and publishes customer.folders.backfill_requested once', async () => {
    const { organization, user, folder } = await setup();
    const params = {
      organizationId: organization.id,
      userId: user.id,
      clientFoldersEnabled: true,
      clientFoldersParentFolderId: folder.id,
    };

    const result = await useCase.execute(params);

    expect(result).toEqual({
      clientFoldersEnabled: true,
      clientFoldersParentFolder: { id: folder.id, name: 'Clientes' },
      portalEnabled: false,
      clientFolderTemplate: [],
    });
    expect(publishedFor(organization.id)).toHaveLength(1);
    expect(publishedFor(organization.id)[0][2]).toMatchObject({
      organizationId: organization.id,
      requestedByUserId: user.id,
    });

    await useCase.execute(params);
    expect(publishedFor(organization.id)).toHaveLength(1);
  });

  it('rejects enabling without a parent', async () => {
    const { organization, user } = await setup();
    await expect(
      useCase.execute({
        organizationId: organization.id,
        userId: user.id,
        clientFoldersEnabled: true,
        clientFoldersParentFolderId: null,
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.selectParentFolder',
    });
    expect(publishedFor(organization.id)).toEqual([]);
  });

  it('rejects a parent from another organization', async () => {
    const { organization, user } = await setup();
    const other = await setup();

    await expect(
      useCase.execute({
        organizationId: organization.id,
        userId: user.id,
        clientFoldersEnabled: true,
        clientFoldersParentFolderId: other.folder.id,
      }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.documents.folderNotFound',
    });
    expect(await CustomerSettings.findByPk(organization.id)).toBeNull();
    expect(publishedFor(organization.id)).toEqual([]);
  });

  it('rejects a trashed parent', async () => {
    const { organization, user } = await setup();
    const trashed = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        name: 'Lixeira',
        deletedAt: new Date(),
      },
    });

    await expect(
      useCase.execute({
        organizationId: organization.id,
        userId: user.id,
        clientFoldersEnabled: true,
        clientFoldersParentFolderId: trashed.id,
      }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.documents.folderNotFound',
    });
    expect(await CustomerSettings.findByPk(organization.id)).toBeNull();
  });

  it('changing the parent while enabled does not publish a backfill', async () => {
    const { organization, user, folder } = await setup();
    const second = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        createdByUserId: user.id,
        name: 'Outra',
      },
    });
    await useCase.execute({
      organizationId: organization.id,
      userId: user.id,
      clientFoldersEnabled: true,
      clientFoldersParentFolderId: folder.id,
    });
    expect(publishedFor(organization.id)).toHaveLength(1);

    const result = await useCase.execute({
      organizationId: organization.id,
      userId: user.id,
      clientFoldersEnabled: true,
      clientFoldersParentFolderId: second.id,
    });

    expect(result.clientFoldersParentFolder).toEqual({
      id: second.id,
      name: 'Outra',
    });
    expect(publishedFor(organization.id)).toHaveLength(1);
  });

  it('disabling keeps the parent id and publishes nothing', async () => {
    const { organization, user, folder } = await setup();
    await useCase.execute({
      organizationId: organization.id,
      userId: user.id,
      clientFoldersEnabled: true,
      clientFoldersParentFolderId: folder.id,
    });

    const result = await useCase.execute({
      organizationId: organization.id,
      userId: user.id,
      clientFoldersEnabled: false,
      clientFoldersParentFolderId: folder.id,
    });

    expect(result.clientFoldersEnabled).toBe(false);
    const row = await CustomerSettings.findByPk(organization.id);
    expect(row?.clientFoldersParentFolderId).toBe(folder.id);
    expect(publishedFor(organization.id)).toHaveLength(1);
  });

  it('disabling without a parent id keeps the stored parent', async () => {
    const { organization, user, folder } = await setup();
    await useCase.execute({
      organizationId: organization.id,
      userId: user.id,
      clientFoldersEnabled: true,
      clientFoldersParentFolderId: folder.id,
    });

    const result = await useCase.execute({
      organizationId: organization.id,
      userId: user.id,
      clientFoldersEnabled: false,
    });

    expect(result.clientFoldersEnabled).toBe(false);
    expect(result.clientFoldersParentFolder).toEqual({
      id: folder.id,
      name: 'Clientes',
    });
    const row = await CustomerSettings.findByPk(organization.id);
    expect(row?.clientFoldersParentFolderId).toBe(folder.id);
  });
  describe('portalEnabled', () => {
    it('rejects enabling the portal while client folders are off', async () => {
      const { organization, user } = await setup();
      await expect(
        useCase.execute({
          organizationId: organization.id,
          userId: user.id,
          clientFoldersEnabled: false,
          portalEnabled: true,
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.customers.enableFoldersBeforePortal',
      });
    });

    it('enables the portal together with client folders', async () => {
      const { organization, user, folder } = await setup();
      const result = await useCase.execute({
        organizationId: organization.id,
        userId: user.id,
        clientFoldersEnabled: true,
        clientFoldersParentFolderId: folder.id,
        portalEnabled: true,
      });
      expect(result.portalEnabled).toBe(true);
      expect(
        (await CustomerSettings.findByPk(organization.id))?.portalEnabled,
      ).toBe(true);
    });

    it('keeps the stored value when portalEnabled is omitted', async () => {
      const { organization, user, folder } = await setup();
      const base = {
        organizationId: organization.id,
        userId: user.id,
        clientFoldersEnabled: true,
        clientFoldersParentFolderId: folder.id,
      };
      await useCase.execute({ ...base, portalEnabled: true });
      const result = await useCase.execute(base);
      expect(result.portalEnabled).toBe(true);
    });

    it('turns the portal off when client folders are disabled', async () => {
      const { organization, user, folder } = await setup();
      const base = { organizationId: organization.id, userId: user.id };
      await useCase.execute({
        ...base,
        clientFoldersEnabled: true,
        clientFoldersParentFolderId: folder.id,
        portalEnabled: true,
      });
      const result = await useCase.execute({
        ...base,
        clientFoldersEnabled: false,
      });
      expect(result.portalEnabled).toBe(false);
    });
  });

  describe('clientFolderTemplate', () => {
    it('stores the trimmed list and GET returns it', async () => {
      const { organization, user, folder } = await setup();
      const result = await useCase.execute({
        organizationId: organization.id,
        userId: user.id,
        clientFoldersEnabled: true,
        clientFoldersParentFolderId: folder.id,
        clientFolderTemplate: [' Fiscal ', 'Contábil'],
      });
      expect(result.clientFolderTemplate).toEqual(['Fiscal', 'Contábil']);
      expect(
        (await getUseCase.execute({ organizationId: organization.id }))
          .clientFolderTemplate,
      ).toEqual(['Fiscal', 'Contábil']);
    });

    it('keeps the stored list when the field is omitted', async () => {
      const { organization, user, folder } = await setup();
      const base = {
        organizationId: organization.id,
        userId: user.id,
        clientFoldersEnabled: true,
        clientFoldersParentFolderId: folder.id,
      };
      await useCase.execute({ ...base, clientFolderTemplate: ['Fiscal'] });
      const result = await useCase.execute(base);
      expect(result.clientFolderTemplate).toEqual(['Fiscal']);
    });

    it('clears the list with an empty array', async () => {
      const { organization, user, folder } = await setup();
      const base = {
        organizationId: organization.id,
        userId: user.id,
        clientFoldersEnabled: true,
        clientFoldersParentFolderId: folder.id,
      };
      await useCase.execute({ ...base, clientFolderTemplate: ['Fiscal'] });
      const result = await useCase.execute({
        ...base,
        clientFolderTemplate: [],
      });
      expect(result.clientFolderTemplate).toEqual([]);
    });

    it('rejects an invalid list with 400 and saves nothing', async () => {
      const { organization, user, folder } = await setup();
      await expect(
        useCase.execute({
          organizationId: organization.id,
          userId: user.id,
          clientFoldersEnabled: true,
          clientFoldersParentFolderId: folder.id,
          clientFolderTemplate: ['Fiscal', 'fiscal'],
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.customers.folderTemplate.repeated',
      });
      expect(await CustomerSettings.findByPk(organization.id)).toBeNull();
      expect(publishedFor(organization.id)).toEqual([]);
    });
  });
});
