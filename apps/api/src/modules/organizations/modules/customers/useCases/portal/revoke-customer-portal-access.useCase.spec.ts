import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { createCustomerAccount } from '../../../../../../../tests/factories/customerAccount.factory';
import { AuditService } from '../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../audit/services/security-alert.service';
import CustomerAccount from '../../../../../../database/models/customer-account.model';
import CustomerAccountToken from '../../../../../../database/models/customer-account-token.model';
import { createPortalToken } from '../../../../../portal/auth/portal-tokens';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { RevokeCustomerPortalAccessUseCase } from './revoke-customer-portal-access.useCase';
import { GetCustomerPortalAccessUseCase } from './get-customer-portal-access.useCase';
import { setupPortalOrg } from '../../../../../../../tests/helpers/portal';

describe('RevokeCustomerPortalAccessUseCase', () => {
  let module: TestingModule;
  let useCase: RevokeCustomerPortalAccessUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        RevokeCustomerPortalAccessUseCase,
        GetCustomerPortalAccessUseCase,
        GetCurrentMemberUseCase,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();
    useCase = module.get(RevokeCustomerPortalAccessUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  it('disables the account and marks unused tokens as used', async () => {
    const s = await setupPortalOrg();
    const account = await createCustomerAccount({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      status: 'active',
    });
    await account.sequelize!.transaction(async (t) => {
      await createPortalToken(account.id, 'invite', 60_000, t);
      await createPortalToken(account.id, 'reset', 60_000, t);
    });

    const result = await useCase.execute({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      userId: s.user.id,
    });

    expect(result.status).toBe('disabled');
    expect((await CustomerAccount.findByPk(account.id))?.status).toBe(
      'disabled',
    );
    const tokens = await CustomerAccountToken.findAll({
      where: { customerAccountId: account.id },
    });
    expect(tokens).toHaveLength(2);
    expect(tokens.every((t) => t.usedAt !== null)).toBe(true);
  });

  it('404s without an account or for another organization', async () => {
    const s = await setupPortalOrg();
    const other = await setupPortalOrg();
    await createCustomerAccount({
      organizationId: other.organization.id,
      customerId: other.customer.id,
    });
    const base = { organizationId: s.organization.id, userId: s.user.id };
    await expect(
      useCase.execute({ ...base, customerId: s.customer.id }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.customers.portalNoAccess',
    });
    await expect(
      useCase.execute({ ...base, customerId: other.customer.id }),
    ).rejects.toMatchObject({ status: 404, code: 'errors.customers.notFound' });
    expect(
      (
        await CustomerAccount.findOne({
          where: { customerId: other.customer.id },
        })
      )?.status,
    ).toBe('active');
  });
});
