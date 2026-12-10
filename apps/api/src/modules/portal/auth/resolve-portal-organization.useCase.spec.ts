import { NotFoundException } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { setupPortalOrg } from '../../../../tests/helpers/portal';
import CustomerSettings from '../../../database/models/customer-settings.model';
import Subscription from '../../../database/models/subscription.model';
import Organization from '../../../database/models/organization.model';
import { SubscriptionStatus } from '../../../database/enums/SubscriptionStatus';
import { CheckCustomerProductActiveUseCase } from '../../organizations/modules/customers/useCases/check-customer-product-active.useCase';
import { ResolvePortalOrganizationUseCase } from './resolve-portal-organization.useCase';

describe('ResolvePortalOrganizationUseCase', () => {
  let module: TestingModule;
  let useCase: ResolvePortalOrganizationUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        ResolvePortalOrganizationUseCase,
        CheckCustomerProductActiveUseCase,
      ],
    }).compile();
    useCase = module.get(ResolvePortalOrganizationUseCase);
  }, 60000);

  afterAll(async () => {
    await module.close();
  });

  const NOT_FOUND = 'Portal não encontrado';

  it('resolves an enabled portal by slug (case-insensitive)', async () => {
    const { organization } = await setupPortalOrg();
    const result = await useCase.execute({
      slug: organization.slug.toUpperCase(),
    });
    expect(result).toEqual({
      organizationId: organization.id,
      name: organization.name,
      defaultLanguage: 'pt-BR',
    });
  });

  it('answers the same 404 for unknown slug, disabled portal, product inactive, inactive and deleted org', async () => {
    const disabled = await setupPortalOrg({ portalEnabled: false });
    const lapsed = await setupPortalOrg();
    await Subscription.update(
      { status: SubscriptionStatus.CANCELED },
      { where: { organizationId: lapsed.organization.id } },
    );
    const inactive = await setupPortalOrg();
    await Organization.update(
      { isActive: false },
      { where: { id: inactive.organization.id } },
    );
    const deleted = await setupPortalOrg();
    await Organization.destroy({ where: { id: deleted.organization.id } });
    const noClientFolders = await setupPortalOrg();
    await CustomerSettings.update(
      { clientFoldersEnabled: false },
      { where: { organizationId: noClientFolders.organization.id } },
    );

    const slugs = [
      'nao-existe-xyz',
      disabled.organization.slug,
      lapsed.organization.slug,
      inactive.organization.slug,
      deleted.organization.slug,
      noClientFolders.organization.slug,
    ];
    for (const slug of slugs) {
      const err = await useCase.execute({ slug }).catch((e) => e);
      expect(err).toBeInstanceOf(NotFoundException);
      expect(err.message).toBe(NOT_FOUND);
    }
  });
});
