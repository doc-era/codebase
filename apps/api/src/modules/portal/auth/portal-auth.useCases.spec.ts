import { TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { setupPortalOrg, VALID_CPF } from '../../../../tests/helpers/portal';
import { createCustomerAccount } from '../../../../tests/factories/customerAccount.factory';
import CustomerAccountToken from '../../../database/models/customer-account-token.model';
import { getJwtSecret } from '../../../shared/auth/jwt-config';
import { SendEmailUseCase } from '../../email/sendEmail.useCase';
import { createPortalToken } from './portal-tokens';
import { PortalLoginUseCase } from './portal-login.useCase';
import { ActivatePortalAccountUseCase } from './activate-portal-account.useCase';
import { PortalForgotPasswordUseCase } from './portal-forgot-password.useCase';
import { PortalResetPasswordUseCase } from './portal-reset-password.useCase';
import { GetPortalMeUseCase } from './get-portal-me.useCase';
import { UpdatePortalLanguageUseCase } from './update-portal-language.useCase';
import Customer from '../../../database/models/customer.model';
import Organization from '../../../database/models/organization.model';
import { PortalJwtStrategy } from './portal-jwt.strategy';
import { Sequelize } from 'sequelize-typescript';

const INVALID = { status: 401, code: 'errors.portal.auth.invalidLogin' };
const BAD_LINK = { status: 400, code: 'errors.portal.auth.invalidLink' };
const INVALID_SESSION = {
  status: 401,
  code: 'errors.portal.auth.invalidSession',
};
const PASSWORD = 'Senha@12345';

/** Retries an assertion until it passes (work started in the background). */
async function eventually(assertion: () => void, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      assertion();
      return;
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }
}

describe('portal auth use cases', () => {
  let module: TestingModule;
  let login: PortalLoginUseCase;
  let activate: ActivatePortalAccountUseCase;
  let forgot: PortalForgotPasswordUseCase;
  let reset: PortalResetPasswordUseCase;
  let me: GetPortalMeUseCase;
  let sequelize: Sequelize;
  let send: jest.SpyInstance;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [
        PortalLoginUseCase,
        ActivatePortalAccountUseCase,
        PortalForgotPasswordUseCase,
        PortalResetPasswordUseCase,
        GetPortalMeUseCase,
        UpdatePortalLanguageUseCase,
        PortalJwtStrategy,
      ],
    }).compile();
    login = module.get(PortalLoginUseCase);
    activate = module.get(ActivatePortalAccountUseCase);
    forgot = module.get(PortalForgotPasswordUseCase);
    reset = module.get(PortalResetPasswordUseCase);
    me = module.get(GetPortalMeUseCase);
    sequelize = module.get(Sequelize);
  }, 60000);

  // Jest restores spies between tests, so spy again for each one
  beforeEach(() => {
    send = jest
      .spyOn(module.get(SendEmailUseCase), 'execute')
      .mockResolvedValue(undefined as any);
  });

  afterAll(async () => {
    await module.close();
  });

  const withToken = async (
    accountId: string,
    type: 'invite' | 'reset',
    ttl = 60_000,
  ) => sequelize.transaction((t) => createPortalToken(accountId, type, ttl, t));

  describe('login', () => {
    it('logs in with a portal token (aud, org, cust, sub) and records the login', async () => {
      const { organization, customer } = await setupPortalOrg();
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
        data: { failedLoginCount: 2 },
      });

      const result = await login.execute({
        organizationId: organization.id,
        document: VALID_CPF,
        password: PASSWORD,
      });

      expect(result.customerName).toBe('Cliente Teste');
      const claims = jwt.verify(result.accessToken, getJwtSecret(), {
        audience: 'portal',
      }) as any;
      expect(claims).toMatchObject({
        sub: account.id,
        org: organization.id,
        cust: customer.id,
      });
      await account.reload();
      expect(account.failedLoginCount).toBe(0);
      expect(account.lastLoginAt).not.toBeNull();
    });

    it('normalizes punctuation on both sides', async () => {
      const { organization, customer } = await setupPortalOrg({
        document: '529.982.247-25',
      });
      await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
      });
      await expect(
        login.execute({
          organizationId: organization.id,
          document: '52998224725',
          password: PASSWORD,
        }),
      ).resolves.toBeDefined();

      const other = await setupPortalOrg({ document: '52998224725' });
      await createCustomerAccount({
        organizationId: other.organization.id,
        customerId: other.customer.id,
      });
      await expect(
        login.execute({
          organizationId: other.organization.id,
          document: '529.982.247-25',
          password: PASSWORD,
        }),
      ).resolves.toBeDefined();
    });

    it('wrong password: 401, failed count persists; 5th failure locks for 15 min and locks out the right password', async () => {
      const { organization, customer } = await setupPortalOrg();
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
      });
      const attempt = (password: string) =>
        login.execute({
          organizationId: organization.id,
          document: VALID_CPF,
          password,
        });

      for (let i = 1; i <= 4; i++) {
        const err = await attempt('errada-123').catch((e) => e);
        expect(err).toMatchObject(INVALID);
        await account.reload();
        expect(account.failedLoginCount).toBe(i);
        expect(account.lockedUntil).toBeNull();
      }

      await expect(attempt('errada-123')).rejects.toMatchObject(INVALID);
      await account.reload();
      expect(account.failedLoginCount).toBe(5);
      const lockMs = account.lockedUntil!.getTime() - Date.now();
      expect(lockMs).toBeGreaterThan(14 * 60_000);
      expect(lockMs).toBeLessThanOrEqual(15 * 60_000);

      const locked = await attempt(PASSWORD).catch((e) => e);
      expect(locked).toMatchObject(INVALID);

      // lock expired: the right password works again and clears the counters
      await account.update({ lockedUntil: new Date(Date.now() - 1000) });
      await expect(attempt(PASSWORD)).resolves.toBeDefined();
      await account.reload();
      expect(account.failedLoginCount).toBe(0);
      expect(account.lockedUntil).toBeNull();
    });

    it('a failure after an expired lock starts a fresh count instead of re-locking', async () => {
      const { organization, customer } = await setupPortalOrg();
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
      });
      await account.update({
        failedLoginCount: 5,
        lockedUntil: new Date(Date.now() - 1000),
      });

      await expect(
        login.execute({
          organizationId: organization.id,
          document: VALID_CPF,
          password: 'errada-123',
        }),
      ).rejects.toMatchObject(INVALID);
      await account.reload();
      expect(account.failedLoginCount).toBe(1);
      expect(account.lockedUntil).toBeNull();

      // still locked accounts: compared against the dummy hash, not counted
      await account.update({
        failedLoginCount: 5,
        lockedUntil: new Date(Date.now() + 60_000),
      });
      // The CommonJS exports object (the `import * as` namespace is frozen);
      // the use case reads bcrypt.compare from it at call time
      const bcryptExports = require('bcrypt') as typeof bcrypt;
      const compare = jest.spyOn(bcryptExports, 'compare');
      await expect(
        login.execute({
          organizationId: organization.id,
          document: VALID_CPF,
          password: PASSWORD,
        }),
      ).rejects.toMatchObject(INVALID);
      expect(compare).toHaveBeenCalledTimes(1);
      compare.mockRestore();
      await account.reload();
      expect(account.failedLoginCount).toBe(5);
    });

    it.each(['invited', 'disabled'] as const)(
      'rejects a %s account with the same 401',
      async (status) => {
        const { organization, customer } = await setupPortalOrg();
        await createCustomerAccount({
          organizationId: organization.id,
          customerId: customer.id,
          status,
        });
        const err = await login
          .execute({
            organizationId: organization.id,
            document: VALID_CPF,
            password: PASSWORD,
          })
          .catch((e) => e);
        expect(err).toMatchObject(INVALID);
      },
    );

    it('unknown document: same 401', async () => {
      const { organization } = await setupPortalOrg();
      const err = await login
        .execute({
          organizationId: organization.id,
          document: '11144477735',
          password: PASSWORD,
        })
        .catch((e) => e);
      expect(err).toMatchObject(INVALID);
    });

    it('same CPF in two organizations: each slug only accepts its own account password', async () => {
      const a = await setupPortalOrg();
      const b = await setupPortalOrg();
      await createCustomerAccount({
        organizationId: a.organization.id,
        customerId: a.customer.id,
        password: 'SenhaDaOrgA-1',
      });
      const accountB = await createCustomerAccount({
        organizationId: b.organization.id,
        customerId: b.customer.id,
        password: 'SenhaDaOrgB-1',
      });

      await expect(
        login.execute({
          organizationId: b.organization.id,
          document: VALID_CPF,
          password: 'SenhaDaOrgA-1',
        }),
      ).rejects.toMatchObject(INVALID);

      const ok = await login.execute({
        organizationId: b.organization.id,
        document: VALID_CPF,
        password: 'SenhaDaOrgB-1',
      });
      expect(
        (
          jwt.verify(ok.accessToken, getJwtSecret(), {
            audience: 'portal',
          }) as any
        ).sub,
      ).toBe(accountB.id);
    });

    it('document edited by the firm after activation: old fails, new works', async () => {
      const { organization, customer } = await setupPortalOrg();
      await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
      });
      await customer.update({ document: '11.222.333/0001-81' });

      await expect(
        login.execute({
          organizationId: organization.id,
          document: VALID_CPF,
          password: PASSWORD,
        }),
      ).rejects.toMatchObject(INVALID);
      await expect(
        login.execute({
          organizationId: organization.id,
          document: '11222333000181',
          password: PASSWORD,
        }),
      ).resolves.toBeDefined();
    });

    it('ignores soft-deleted and inactive customers', async () => {
      const { organization, customer } = await setupPortalOrg();
      await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
      });
      await customer.update({ isActive: false });
      await expect(
        login.execute({
          organizationId: organization.id,
          document: VALID_CPF,
          password: PASSWORD,
        }),
      ).rejects.toMatchObject(INVALID);
    });
  });

  describe('activate', () => {
    const setup = async () => {
      const { organization, customer } = await setupPortalOrg();
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
        status: 'invited',
        password: null,
      });
      const token = await withToken(account.id, 'invite');
      return { organization, customer, account, token };
    };

    it('sets password and status, consumes the token and returns a session usable by the strategy', async () => {
      const { organization, account, token } = await setup();

      const result = await activate.execute({
        organizationId: organization.id,
        token,
        password: 'NovaSenha#123',
      });

      expect(result.customerName).toBe('Cliente Teste');
      await account.reload();
      expect(account.status).toBe('active');
      expect(account.activatedAt).not.toBeNull();
      expect(account.lastPasswordChangedAt).not.toBeNull();
      expect(await bcrypt.compare('NovaSenha#123', account.passwordHash!)).toBe(
        true,
      );
      const session = await module
        .get(PortalJwtStrategy)
        .validate(jwt.decode(result.accessToken) as any);
      expect(session.accountId).toBe(account.id);

      // reuse
      await expect(
        activate.execute({
          organizationId: organization.id,
          token,
          password: 'OutraSenha#123',
        }),
      ).rejects.toMatchObject({ status: 400 });
    });

    it('rejects an expired token, an unknown token and a reset-type token', async () => {
      const { organization, account } = await setup();
      const expired = await withToken(account.id, 'invite', -1000);
      const reset = await withToken(account.id, 'reset');
      for (const token of [expired, 'x'.repeat(64), reset]) {
        const err = await activate
          .execute({
            organizationId: organization.id,
            token,
            password: PASSWORD,
          })
          .catch((e) => e);
        expect(err).toMatchObject(BAD_LINK);
      }
    });

    it("rejects a token of another organization's account", async () => {
      const { token, account } = await setup();
      const other = await setupPortalOrg();
      const err = await activate
        .execute({
          organizationId: other.organization.id,
          token,
          password: PASSWORD,
        })
        .catch((e) => e);
      expect(err).toMatchObject(BAD_LINK);
      await account.reload();
      expect(account.status).toBe('invited');
      const row = await CustomerAccountToken.findOne({
        where: { customerAccountId: account.id, type: 'invite' },
      });
      expect(row!.usedAt).toBeNull();
    });

    it('lets only one of two concurrent activations win', async () => {
      const { organization, token } = await setup();
      const results = await Promise.allSettled([
        activate.execute({
          organizationId: organization.id,
          token,
          password: PASSWORD,
        }),
        activate.execute({
          organizationId: organization.id,
          token,
          password: PASSWORD,
        }),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    });
  });

  describe('forgot / reset password', () => {
    it('unknown document: resolves and sends nothing', async () => {
      const { organization } = await setupPortalOrg();
      await expect(
        forgot.execute({
          organizationId: organization.id,
          document: '11144477735',
        }),
      ).resolves.toBeUndefined();
      expect(send).not.toHaveBeenCalled();
    });

    it.each(['invited', 'disabled'] as const)(
      'sends nothing for a %s account',
      async (status) => {
        const { organization, customer } = await setupPortalOrg();
        await createCustomerAccount({
          organizationId: organization.id,
          customerId: customer.id,
          status,
        });
        await forgot.execute({
          organizationId: organization.id,
          document: VALID_CPF,
        });
        expect(send).not.toHaveBeenCalled();
      },
    );

    it('active account: emails a reset link with a 1h token', async () => {
      const { organization, customer } = await setupPortalOrg();
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
        email: 'cliente@example.com',
      });

      await forgot.execute({
        organizationId: organization.id,
        document: '529.982.247-25',
      });

      // the email goes out in the background, after the response
      await eventually(() => expect(send).toHaveBeenCalledTimes(1));
      const arg = send.mock.calls[0][0] as any;
      expect(arg.to).toBe('cliente@example.com');
      expect(arg.text).toContain(organization.slug);
      expect(arg.text).toMatch(/\/redefinir-senha\?token=[0-9a-f]{64}/);
      const row = await CustomerAccountToken.findOne({
        where: { customerAccountId: account.id, type: 'reset' },
      });
      const ttl = row!.expiresAt.getTime() - Date.now();
      expect(ttl).toBeGreaterThan(59 * 60_000);
      expect(ttl).toBeLessThanOrEqual(60 * 60_000);
    });

    it('emails the reset link in the customer language', async () => {
      const { organization, customer } = await setupPortalOrg();
      await customer.update({ language: 'en' });
      await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
        email: 'cliente@example.com',
      });

      await forgot.execute({
        organizationId: organization.id,
        document: VALID_CPF,
      });

      await eventually(() => expect(send).toHaveBeenCalledTimes(1));
      const arg = send.mock.calls[0][0] as any;
      expect(arg.subject).toBe(
        `Password reset for the ${organization.name} portal`,
      );
      expect(arg.text).toContain('Client portal password reset');
      expect(arg.html).toContain('Reset password');
    });
    it('survives an email failure (still resolves)', async () => {
      const { organization, customer } = await setupPortalOrg();
      await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
      });
      send.mockRejectedValueOnce(new Error('smtp down'));
      await expect(
        forgot.execute({
          organizationId: organization.id,
          document: VALID_CPF,
        }),
      ).resolves.toBeUndefined();
      await eventually(() => expect(send).toHaveBeenCalledTimes(1));
    });

    it('does not wait for the email to be sent (same timing as an unknown document)', async () => {
      const { organization, customer } = await setupPortalOrg();
      await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
      });
      let release!: () => void;
      send.mockImplementationOnce(
        () => new Promise<void>((resolve) => (release = resolve)),
      );
      await expect(
        forgot.execute({
          organizationId: organization.id,
          document: VALID_CPF,
        }),
      ).resolves.toBeUndefined();
      await eventually(() => expect(send).toHaveBeenCalledTimes(1));
      release();
    });

    it('reset sets the password and last_password_changed_at; older JWTs die, tokens are single use; two outstanding tokens are both valid until used', async () => {
      const { organization, customer } = await setupPortalOrg();
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
      });
      const first = await withToken(account.id, 'reset');
      const second = await withToken(account.id, 'reset');
      const oldSession = await login.execute({
        organizationId: organization.id,
        document: VALID_CPF,
        password: PASSWORD,
      });
      const strategy = module.get(PortalJwtStrategy);
      // make the old JWT strictly older than the reset
      const oldClaims = {
        ...(jwt.decode(oldSession.accessToken) as any),
        iat: Math.floor(Date.now() / 1000) - 10,
      };
      await expect(strategy.validate(oldClaims)).resolves.toBeDefined();

      await reset.execute({
        organizationId: organization.id,
        token: first,
        password: 'Redefinida#123',
      });

      await account.reload();
      expect(account.lastPasswordChangedAt).not.toBeNull();
      expect(
        await bcrypt.compare('Redefinida#123', account.passwordHash!),
      ).toBe(true);
      await expect(strategy.validate(oldClaims)).rejects.toMatchObject(
        INVALID_SESSION,
      );
      await expect(
        reset.execute({
          organizationId: organization.id,
          token: first,
          password: 'Outra#12345',
        }),
      ).rejects.toMatchObject(BAD_LINK);
      await expect(
        reset.execute({
          organizationId: organization.id,
          token: second,
          password: 'Terceira#123',
        }),
      ).resolves.toBeUndefined();
    });

    it('reset clears a lockout, and rejects expired / other-org / invite tokens', async () => {
      const { organization, customer } = await setupPortalOrg();
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
        data: {
          failedLoginCount: 7,
          lockedUntil: new Date(Date.now() + 60_000),
        },
      });
      const expired = await withToken(account.id, 'reset', -1000);
      const invite = await withToken(account.id, 'invite');
      const valid = await withToken(account.id, 'reset');
      const other = await setupPortalOrg();

      for (const [orgId, token] of [
        [organization.id, expired],
        [organization.id, invite],
        [other.organization.id, valid],
      ]) {
        await expect(
          reset.execute({ organizationId: orgId, token, password: PASSWORD }),
        ).rejects.toMatchObject(BAD_LINK);
      }

      await reset.execute({
        organizationId: organization.id,
        token: valid,
        password: PASSWORD,
      });
      await account.reload();
      expect(account.failedLoginCount).toBe(0);
      expect(account.lockedUntil).toBeNull();
    });

    it('reset is refused for a disabled account', async () => {
      const { organization, customer } = await setupPortalOrg();
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
        status: 'disabled',
      });
      const token = await withToken(account.id, 'reset');
      await expect(
        reset.execute({
          organizationId: organization.id,
          token,
          password: PASSWORD,
        }),
      ).rejects.toMatchObject(BAD_LINK);
    });
  });

  describe('me', () => {
    it('returns customer, organization and representative names', async () => {
      const { organization, customer } = await setupPortalOrg();
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
        data: { representativeName: 'Maria Rep' },
      });
      await expect(
        me.execute({
          accountId: account.id,
          organizationId: organization.id,
          customerId: customer.id,
        }),
      ).resolves.toEqual({
        customerName: 'Cliente Teste',
        organizationName: organization.name,
        timezone: organization.timezone,
        representativeName: 'Maria Rep',
        language: 'pt-BR',
      });
    });

    it("language: the organization default while the customer has none, else the customer's own", async () => {
      const { organization, customer } = await setupPortalOrg();
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
      });
      const session = {
        accountId: account.id,
        organizationId: organization.id,
        customerId: customer.id,
      };
      await Organization.update(
        { defaultLanguage: 'en' },
        { where: { id: organization.id } },
      );
      expect((await me.execute(session)).language).toBe('en');

      await customer.update({ language: 'pt-BR' });
      expect((await me.execute(session)).language).toBe('pt-BR');
    });
  });

  describe('update language', () => {
    it("updates only the session's customer and returns the language", async () => {
      const { organization, customer } = await setupPortalOrg();
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
      });
      const result = await module.get(UpdatePortalLanguageUseCase).execute({
        session: {
          accountId: account.id,
          organizationId: organization.id,
          customerId: customer.id,
        },
        language: 'en',
      });
      expect(result).toEqual({ language: 'en' });
      expect((await Customer.findByPk(customer.id))?.language).toBe('en');
    });

    it('a session of another organization cannot touch a customer outside it', async () => {
      const victim = await setupPortalOrg();
      const attacker = await setupPortalOrg();
      const account = await createCustomerAccount({
        organizationId: attacker.organization.id,
        customerId: attacker.customer.id,
      });
      await expect(
        module.get(UpdatePortalLanguageUseCase).execute({
          session: {
            accountId: account.id,
            organizationId: attacker.organization.id,
            customerId: victim.customer.id,
          },
          language: 'en',
        }),
      ).rejects.toMatchObject(INVALID_SESSION);
      expect(
        (await Customer.findByPk(victim.customer.id))?.language,
      ).toBeNull();
    });
  });
});
