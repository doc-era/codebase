import { TestingModule } from '@nestjs/testing';
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import { CustomerFoldersBackfillRequestedPublisher } from '../../events/customer-folders-backfill-requested.publisher';
import { RequestApplyFolderTemplatesUseCase } from './request-apply-folder-templates.useCase';

describe('RequestApplyFolderTemplatesUseCase', () => {
  let module: TestingModule;
  let useCase: RequestApplyFolderTemplatesUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        RequestApplyFolderTemplatesUseCase,
        CustomerFoldersBackfillRequestedPublisher,
      ],
    }).compile();
    useCase = module.get(RequestApplyFolderTemplatesUseCase);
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
    const folder = await createDocumentFolder({
      data: { organizationId: organization.id, createdByUserId: user.id },
    });
    return { organization, user, folder };
  };

  it('publishes when client folders are enabled', async () => {
    const { organization, user, folder } = await setup();
    await CustomerSettings.create({
      organizationId: organization.id,
      clientFoldersEnabled: true,
      clientFoldersParentFolderId: folder.id,
    });

    await useCase.execute({ organizationId: organization.id, userId: user.id });

    const calls = publishedFor(organization.id);
    expect(calls).toHaveLength(1);
    expect(calls[0][2]).toMatchObject({
      organizationId: organization.id,
      requestedByUserId: user.id,
      applyTemplates: true,
    });
  });

  it('rejects when disabled', async () => {
    const { organization, user, folder } = await setup();
    await CustomerSettings.create({
      organizationId: organization.id,
      clientFoldersEnabled: false,
      clientFoldersParentFolderId: folder.id,
    });

    await expect(
      useCase.execute({ organizationId: organization.id, userId: user.id }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.enableFoldersFirst',
    });
    expect(publishedFor(organization.id)).toEqual([]);
  });

  it('rejects when there is no settings row', async () => {
    const { organization, user } = await setup();
    await expect(
      useCase.execute({ organizationId: organization.id, userId: user.id }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.enableFoldersFirst',
    });
    expect(publishedFor(organization.id)).toEqual([]);
  });
});
