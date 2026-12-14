import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../../tests/mocks/email.mockModule';
import { createCustomerAccount } from '../../../../../../../tests/factories/customerAccount.factory';
import { AuditService } from '../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../audit/services/security-alert.service';
import { PortalInvitationEmailUseCase } from '../../../../../email/emails/portalInvitation.useCase';
import CustomerAccountToken from '../../../../../../database/models/customer-account-token.model';
import { createPortalToken } from '../../../../../portal/auth/portal-tokens';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { ResendPortalInviteUseCase } from './resend-portal-invite.useCase';
import { GetCustomerPortalAccessUseCase } from './get-customer-portal-access.useCase';
import { setupPortalOrg } from '../../../../../../../tests/helpers/portal';
import { randomUUID } from 'node:crypto';

describe('ResendPortalInviteUseCase', () => {
  let module: TestingModule;
  let useCase: ResendPortalInviteUseCase;
  let sendSpy: jest.SpyInstance;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [
        ResendPortalInviteUseCase,
        GetCustomerPortalAccessUseCase,
        GetCurrentMemberUseCase,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();
    useCase = module.get(ResendPortalInviteUseCase);
    sendSpy = jest
      .spyOn(module.get(PortalInvitationEmailUseCase), 'execute')
      .mockResolvedValue();
  });

  beforeEach(() => sendSpy.mockClear());

  afterAll(async () => {
    await module.close();
  });

  const run = (s: Awaited<ReturnType<typeof setupPortalOrg>>) =>
    useCase.execute({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      userId: s.user.id,
    });

  it('invalidates previous unused invite tokens and sends a fresh link', async () => {
    const s = await setupPortalOrg();
    const account = await createCustomerAccount({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      status: 'invited',
      password: null,
    });
    const sequelize = account.sequelize!;
    await sequelize.transaction(async (t) => {
      await createPortalToken(account.id, 'invite', 1000 * 60, t);
    });

    const result = await run(s);

    expect(result.status).toBe('invited');
    const tokens = await CustomerAccountToken.findAll({
      where: { customerAccountId: account.id },
    });
    expect(tokens).toHaveLength(2);
    expect(tokens.filter((t) => t.usedAt === null)).toHaveLength(1);
    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(sendSpy.mock.calls[0][0].data.activationLink).toContain(
      '/ativar?token=',
    );
    expect(sendSpy.mock.calls[0][0].to).toBe(account.email);
  });

  it('still succeeds when the email cannot be sent', async () => {
    const s = await setupPortalOrg();
    await createCustomerAccount({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      status: 'invited',
      password: null,
    });
    sendSpy.mockRejectedValueOnce(new Error('smtp down'));
    expect((await run(s)).status).toBe('invited');
  });

  it.each(['active', 'disabled'] as const)(
    'rejects a %s account',
    async (status) => {
      const s = await setupPortalOrg();
      await createCustomerAccount({
        organizationId: s.organization.id,
        customerId: s.customer.id,
        status,
      });
      await expect(run(s)).rejects.toMatchObject({
        status: 400,
        code: 'errors.customers.resendOnlyPending',
      });
      expect(sendSpy).not.toHaveBeenCalled();
    },
  );

  it('404s without an account, and for another organization', async () => {
    const s = await setupPortalOrg();
    await expect(run(s)).rejects.toMatchObject({
      status: 404,
      code: 'errors.customers.portalNoAccess',
    });
    const other = await setupPortalOrg();
    await createCustomerAccount({
      organizationId: other.organization.id,
      customerId: other.customer.id,
      status: 'invited',
    });
    await expect(
      useCase.execute({
        organizationId: s.organization.id,
        customerId: other.customer.id,
        userId: s.user.id,
      }),
    ).rejects.toMatchObject({ status: 404, code: 'errors.customers.notFound' });
    await expect(
      useCase.execute({
        organizationId: s.organization.id,
        customerId: randomUUID(),
        userId: s.user.id,
      }),
    ).rejects.toMatchObject({ status: 404, code: 'errors.customers.notFound' });
  });

  it('emails in the customer language, else the organization default', async () => {
    // Jest restores spies between tests: spy again
    sendSpy = jest
      .spyOn(module.get(PortalInvitationEmailUseCase), 'execute')
      .mockResolvedValue();
    const invited = async (language: 'en' | 'pt-BR' | null) => {
      const s = await setupPortalOrg();
      await s.organization.update({ defaultLanguage: 'en' });
      await s.customer.update({ language });
      await createCustomerAccount({
        organizationId: s.organization.id,
        customerId: s.customer.id,
        status: 'invited',
        password: null,
      });
      sendSpy.mockClear();
      await run(s);
      return { s, arg: sendSpy.mock.calls[0][0] };
    };

    const en = await invited(null);
    expect(en.arg.locale).toBe('en');
    expect(en.arg.subject).toBe(
      `${en.s.organization.name} has invited you to the client portal`,
    );

    const pt = await invited('pt-BR');
    expect(pt.arg.locale).toBe('pt-BR');
    expect(pt.arg.subject).toBe(
      `${pt.s.organization.name} convidou você para o portal do cliente`,
    );
  });
});
