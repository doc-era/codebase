import { TestingModule } from '@nestjs/testing';
import * as jwt from 'jsonwebtoken';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createCustomer } from '../../../../tests/factories/customer.factory';
import { createCustomerAccount } from '../../../../tests/factories/customerAccount.factory';
import CustomerSettings from '../../../database/models/customer-settings.model';
import Customer from '../../../database/models/customer.model';
import CustomerAccount from '../../../database/models/customer-account.model';
import {
  getJwtSecret,
  JWT_ALGORITHM,
  signPortalAccessToken,
  signUserAccessToken,
} from '../../../shared/auth/jwt-config';
import { PortalJwtStrategy } from './portal-jwt.strategy';

type Outcome = { kind: 'fail' | 'success' | 'error'; info?: any };

const run = (
  strategy: PortalJwtStrategy,
  cookies: Record<string, string>,
  headers = {},
) =>
  new Promise<Outcome>((resolve) => {
    const s = strategy as any;
    s.fail = (info: unknown) => resolve({ kind: 'fail', info });
    s.success = (info: unknown) => resolve({ kind: 'success', info });
    s.error = (info: unknown) => resolve({ kind: 'error', info });
    s.authenticate({ cookies, headers });
  });

describe('PortalJwtStrategy', () => {
  let module: TestingModule;
  let strategy: PortalJwtStrategy;
  let organizationId: string;
  let customer: Customer;
  let account: CustomerAccount;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [PortalJwtStrategy],
    }).compile();
    strategy = module.get(PortalJwtStrategy);
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(async () => {
    const organization = await createOrganization({});
    organizationId = organization.id;
    const user = await createUser({});
    const member = await createOrganizationMember({
      data: { organizationId, userId: user.id, isActive: true },
    });
    customer = await createCustomer({
      data: { organizationId, createdByMemberId: member.id },
    });
    await CustomerSettings.create({
      organizationId,
      clientFoldersEnabled: true,
      portalEnabled: true,
    });
    account = await createCustomerAccount({
      organizationId,
      customerId: customer.id,
    });
  });

  const token = () =>
    signPortalAccessToken({
      sub: account.id,
      org: organizationId,
      cust: customer.id,
    });
  const attempt = (t = token()) => run(strategy, { de_portal_at: t });

  const expectRejected = (outcome: Outcome) => {
    if (outcome.kind === 'error') {
      expect(outcome.info?.getStatus?.()).toBe(401);
    } else {
      expect(outcome.kind).toBe('fail');
    }
  };

  it('returns the session for a valid token', async () => {
    const outcome = await attempt();
    expect(outcome.kind).toBe('success');
    expect(outcome.info).toEqual({
      accountId: account.id,
      organizationId,
      customerId: customer.id,
    });
  });

  it('ignores a bearer token (cookie only)', async () => {
    const outcome = await run(
      strategy,
      {},
      { authorization: `Bearer ${token()}` },
    );
    expect(outcome.kind).toBe('fail');
  });

  it('rejects a user-audience token', async () => {
    const userToken = signUserAccessToken({ sub: account.id, email: 'a@b.c' });
    expectRejected(await attempt(userToken));
  });

  it('rejects a token with a different audience signed with the same key', async () => {
    const forged = jwt.sign(
      { sub: account.id, org: organizationId, cust: customer.id },
      getJwtSecret(),
      { algorithm: JWT_ALGORITHM, audience: 'admin' },
    );
    expectRejected(await attempt(forged));
  });

  it.each(['disabled', 'invited'] as const)(
    'rejects a %s account',
    async (status) => {
      await account.update({ status });
      expectRejected(await attempt());
    },
  );

  it('rejects when the token org/customer do not match the account', async () => {
    const other = await createOrganization({});
    const t = signPortalAccessToken({
      sub: account.id,
      org: other.id,
      cust: customer.id,
    });
    expectRejected(await attempt(t));
  });

  it('rejects a soft-deleted customer', async () => {
    await customer.destroy();
    expectRejected(await attempt());
  });

  it('rejects an inactive customer', async () => {
    await customer.update({ isActive: false });
    expectRejected(await attempt());
  });

  it('rejects when the portal is disabled', async () => {
    await CustomerSettings.update(
      { portalEnabled: false },
      { where: { organizationId } },
    );
    expectRejected(await attempt());
  });

  it('rejects when the organization has no customer settings', async () => {
    await CustomerSettings.destroy({ where: { organizationId } });
    expectRejected(await attempt());
  });

  describe('password change vs iat', () => {
    const tokenAt = (iat?: number) =>
      jwt.sign(
        {
          sub: account.id,
          org: organizationId,
          cust: customer.id,
          ...(iat === undefined ? {} : { iat }),
        },
        getJwtSecret(),
        {
          algorithm: JWT_ALGORITHM,
          audience: 'portal',
          expiresIn: '1h',
          noTimestamp: iat === undefined,
        },
      );

    it('accepts a token issued in the same second as the change', async () => {
      const changedAt = new Date('2026-12-10T12:00:00.900Z');
      await account.update({ lastPasswordChangedAt: changedAt });
      const iat = Math.floor(changedAt.getTime() / 1000);
      // exp must be in the future: token is old, so give it a real exp
      const t = jwt.sign(
        {
          sub: account.id,
          org: organizationId,
          cust: customer.id,
          iat,
          exp: iat + 10 * 365 * 86400,
        },
        getJwtSecret(),
        { algorithm: JWT_ALGORITHM, audience: 'portal' },
      );
      expect((await attempt(t)).kind).toBe('success');
    });

    it('rejects a token from the previous second', async () => {
      const changedAt = new Date('2026-12-10T12:00:00.100Z');
      await account.update({ lastPasswordChangedAt: changedAt });
      const iat = Math.floor(changedAt.getTime() / 1000) - 1;
      const t = jwt.sign(
        {
          sub: account.id,
          org: organizationId,
          cust: customer.id,
          iat,
          exp: iat + 10 * 365 * 86400,
        },
        getJwtSecret(),
        { algorithm: JWT_ALGORITHM, audience: 'portal' },
      );
      expectRejected(await attempt(t));
    });

    it('rejects a token without iat when a password change is recorded', async () => {
      await account.update({ lastPasswordChangedAt: new Date() });
      expectRejected(await attempt(tokenAt()));
    });
  });

  it('accepts a fresh token when the password was changed just before', async () => {
    await account.update({ lastPasswordChangedAt: new Date() });
    expect((await attempt()).kind).toBe('success');
  });
});
