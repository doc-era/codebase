import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createCustomerAccount } from '../../../../../../../tests/factories/customerAccount.factory';
import { GetCustomerPortalAccessUseCase } from './get-customer-portal-access.useCase';
import { setupPortalOrg } from '../../../../../../../tests/helpers/portal';
import { randomUUID } from 'node:crypto';

describe('GetCustomerPortalAccessUseCase', () => {
  let module: TestingModule;
  let useCase: GetCustomerPortalAccessUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GetCustomerPortalAccessUseCase],
    }).compile();
    useCase = module.get(GetCustomerPortalAccessUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  it('reports not_invited when there is no account', async () => {
    const s = await setupPortalOrg();
    expect(
      await useCase.execute({
        organizationId: s.organization.id,
        customerId: s.customer.id,
      }),
    ).toEqual({
      status: 'not_invited',
      email: null,
      invitedAt: null,
      activatedAt: null,
      lastLoginAt: null,
      representativeName: null,
      portalUrl: `https://${s.organization.slug}.portal.docera.test/`,
    });
  });

  it('reports the account state', async () => {
    const s = await setupPortalOrg();
    const lastLoginAt = new Date('2026-12-01T10:00:00Z');
    const account = await createCustomerAccount({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      status: 'active',
      email: 'a@example.com',
      data: { lastLoginAt, representativeName: 'Ana' },
    });
    const result = await useCase.execute({
      organizationId: s.organization.id,
      customerId: s.customer.id,
    });
    expect(result).toMatchObject({
      status: 'active',
      email: 'a@example.com',
      representativeName: 'Ana',
      lastLoginAt: lastLoginAt.toISOString(),
      invitedAt: account.invitedAt!.toISOString(),
      activatedAt: account.activatedAt!.toISOString(),
    });
    expect(JSON.stringify(result)).not.toContain('passwordHash');
  });

  it('404s for customers of another organization or unknown', async () => {
    const s = await setupPortalOrg();
    const other = await setupPortalOrg();
    await expect(
      useCase.execute({
        organizationId: s.organization.id,
        customerId: other.customer.id,
      }),
    ).rejects.toMatchObject({ status: 404, code: 'errors.customers.notFound' });
    await expect(
      useCase.execute({
        organizationId: s.organization.id,
        customerId: randomUUID(),
      }),
    ).rejects.toMatchObject({ status: 404, code: 'errors.customers.notFound' });
  });
});
