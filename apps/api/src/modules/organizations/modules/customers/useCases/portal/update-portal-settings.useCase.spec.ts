import { TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { AuditService } from '../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../audit/services/security-alert.service';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import { UpdatePortalSettingsUseCase } from './update-portal-settings.useCase';

describe('UpdatePortalSettingsUseCase', () => {
  let module: TestingModule;
  let useCase: UpdatePortalSettingsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        UpdatePortalSettingsUseCase,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();
    useCase = module.get(UpdatePortalSettingsUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  const setup = async (clientFoldersEnabled: boolean) => {
    const organization = await createOrganizationWithCustomerProduct({
      data: { name: generateUniqueOrgName() },
    });
    const user = await createUser({
      data: { email: generateUniqueEmail('user') },
    });
    await CustomerSettings.create({
      organizationId: organization.id,
      clientFoldersEnabled,
    } as any);
    return { organization, user };
  };

  it('rejects enabling the portal while client folders are off', async () => {
    const { organization, user } = await setup(false);
    await expect(
      useCase.execute({
        organizationId: organization.id,
        userId: user.id,
        portalEnabled: true,
      }),
    ).rejects.toThrow(
      new BadRequestException(
        'Ative as pastas de clientes antes de ativar o portal',
      ),
    );
    const row = await CustomerSettings.findByPk(organization.id);
    expect(row?.portalEnabled).toBe(false);
  });

  it('enables and disables the portal when client folders are on', async () => {
    const { organization, user } = await setup(true);
    const base = { organizationId: organization.id, userId: user.id };
    await useCase.execute({ ...base, portalEnabled: true });
    expect(
      (await CustomerSettings.findByPk(organization.id))?.portalEnabled,
    ).toBe(true);
    await useCase.execute({ ...base, portalEnabled: false });
    expect(
      (await CustomerSettings.findByPk(organization.id))?.portalEnabled,
    ).toBe(false);
  });
});
