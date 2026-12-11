import { TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../../tests/mocks/email.mockModule';
import { createCustomerAccount } from '../../../../../../../tests/factories/customerAccount.factory';
import { AuditService } from '../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../audit/services/security-alert.service';
import { PortalInvitationEmailUseCase } from '../../../../../email/emails/portalInvitation.useCase';
import CustomerAccount from '../../../../../../database/models/customer-account.model';
import CustomerAccountToken from '../../../../../../database/models/customer-account-token.model';
import { hashPortalToken } from '../../../../../portal/auth/portal-tokens';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { InviteCustomerToPortalUseCase } from './invite-customer-to-portal.useCase';
import { GetCustomerPortalAccessUseCase } from './get-customer-portal-access.useCase';
import {
  setupPortalOrg,
  VALID_CNPJ,
  VALID_CPF,
} from '../../../../../../../tests/helpers/portal';
import { randomUUID } from 'node:crypto';

describe('InviteCustomerToPortalUseCase', () => {
  let module: TestingModule;
  let useCase: InviteCustomerToPortalUseCase;
  let emailUseCase: PortalInvitationEmailUseCase;
  let sendSpy: jest.SpyInstance;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [
        InviteCustomerToPortalUseCase,
        GetCustomerPortalAccessUseCase,
        GetCurrentMemberUseCase,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();
    useCase = module.get(InviteCustomerToPortalUseCase);
    emailUseCase = module.get(PortalInvitationEmailUseCase);
  });

  beforeEach(() => {
    sendSpy = jest.spyOn(emailUseCase, 'execute').mockResolvedValue();
  });

  afterEach(() => {
    sendSpy.mockRestore();
  });

  afterAll(async () => {
    await module.close();
  });

  const params = (
    s: Awaited<ReturnType<typeof setupPortalOrg>>,
    extra: Record<string, unknown> = {},
  ) => ({
    organizationId: s.organization.id,
    customerId: s.customer.id,
    userId: s.user.id,
    email: 'cliente@example.com',
    ...extra,
  });

  it('rejects when the portal is disabled', async () => {
    const s = await setupPortalOrg({ portalEnabled: false });
    await expect(useCase.execute(params(s))).rejects.toThrow(
      new BadRequestException('O portal do cliente não está ativo'),
    );
  });

  it('rejects an inactive customer (no account created, no email)', async () => {
    const s = await setupPortalOrg();
    await s.customer.update({ isActive: false });
    await expect(useCase.execute(params(s))).rejects.toThrow(
      new BadRequestException('Cliente inativo não pode ser convidado'),
    );
    expect(
      await CustomerAccount.count({ where: { customerId: s.customer.id } }),
    ).toBe(0);
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('rejects a customer without a document', async () => {
    const s = await setupPortalOrg({ document: null });
    await expect(useCase.execute(params(s))).rejects.toThrow(
      new BadRequestException(
        'Cadastre o CPF/CNPJ do cliente antes de convidar',
      ),
    );
  });

  it('rejects an invalid customer document', async () => {
    const s = await setupPortalOrg({ document: '12345678901' });
    await expect(useCase.execute(params(s))).rejects.toThrow(
      new BadRequestException('CPF/CNPJ do cliente inválido'),
    );
    const s2 = await setupPortalOrg({ document: '123' });
    await expect(useCase.execute(params(s2))).rejects.toThrow(
      new BadRequestException('CPF/CNPJ do cliente inválido'),
    );
  });

  it('still succeeds when the email cannot be sent', async () => {
    const s = await setupPortalOrg();
    sendSpy.mockRejectedValue(new Error('smtp down'));
    const result = await useCase.execute(params(s));
    expect(result.status).toBe('invited');
    const account = await CustomerAccount.findOne({
      where: { customerId: s.customer.id },
    });
    expect(account?.status).toBe('invited');
    expect(
      await CustomerAccountToken.count({
        where: { customerAccountId: account!.id, usedAt: null },
      }),
    ).toBe(1);
  });

  it('requires representative name and a valid CPF for a CNPJ customer', async () => {
    const s = await setupPortalOrg({ document: VALID_CNPJ });
    const message = 'Informe o nome e o CPF do representante legal';
    await expect(useCase.execute(params(s))).rejects.toThrow(
      new BadRequestException(message),
    );
    await expect(
      useCase.execute(
        params(s, { representativeName: 'Ana', representativeCpf: '111' }),
      ),
    ).rejects.toThrow(new BadRequestException(message));
    await expect(
      useCase.execute(params(s, { representativeCpf: VALID_CPF })),
    ).rejects.toThrow(new BadRequestException(message));
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('stores the representative CPF normalized for a CNPJ customer', async () => {
    const s = await setupPortalOrg({ document: VALID_CNPJ });
    await useCase.execute(
      params(s, {
        representativeName: 'Ana Souza',
        representativeCpf: '529.982.247-25',
      }),
    );
    const account = await CustomerAccount.findOne({
      where: { customerId: s.customer.id },
    });
    expect(account?.representativeName).toBe('Ana Souza');
    expect(account?.representativeCpf).toBe(VALID_CPF);
  });

  it('returns 404 for a customer of another organization', async () => {
    const s = await setupPortalOrg();
    const other = await setupPortalOrg();
    await expect(
      useCase.execute({ ...params(s), customerId: other.customer.id }),
    ).rejects.toThrow(NotFoundException);
    expect(
      await CustomerAccount.findOne({
        where: { customerId: other.customer.id },
      }),
    ).toBeNull();
  });

  it('returns 404 for an unknown customer', async () => {
    const s = await setupPortalOrg();
    await expect(
      useCase.execute({ ...params(s), customerId: randomUUID() }),
    ).rejects.toThrow(NotFoundException);
  });

  it('creates the account with the organization of the customer', async () => {
    const s = await setupPortalOrg();
    await useCase.execute(params(s));
    const account = await CustomerAccount.findOne({
      where: { customerId: s.customer.id },
    });
    expect(account?.organizationId).toBe(s.customer.organizationId);
    expect(account?.organizationId).toBe(s.organization.id);
    expect(account?.invitedByMemberId).toBe(s.member.id);
  });

  it('creates an invited account, a 7-day invite token and sends one email', async () => {
    const s = await setupPortalOrg();
    const before = Date.now();

    const result = await useCase.execute(
      params(s, { email: ' Cliente@Example.com ' }),
    );

    expect(result).toMatchObject({
      status: 'invited',
      email: 'cliente@example.com',
      activatedAt: null,
      lastLoginAt: null,
    });
    expect(result.invitedAt).toEqual(expect.any(String));
    expect(result.portalUrl).toBe(
      `https://${s.organization.slug}.portal.docera.test/`,
    );

    const account = await CustomerAccount.findOne({
      where: { customerId: s.customer.id },
    });
    expect(account?.status).toBe('invited');
    expect(account?.passwordHash).toBeNull();

    const tokens = await CustomerAccountToken.findAll({
      where: { customerAccountId: account!.id },
    });
    expect(tokens).toHaveLength(1);
    expect(tokens[0].type).toBe('invite');
    expect(tokens[0].usedAt).toBeNull();
    const ttl = tokens[0].expiresAt.getTime() - before;
    expect(Math.abs(ttl - 7 * 24 * 60 * 60 * 1000)).toBeLessThan(60_000);

    expect(sendSpy).toHaveBeenCalledTimes(1);
    const arg = sendSpy.mock.calls[0][0];
    expect(arg.to).toBe('cliente@example.com');
    expect(arg.subject).toBe(
      `${s.organization.name} convidou você para o portal do cliente`,
    );
    const link: string = arg.data.activationLink;
    expect(
      link.startsWith(
        `https://${s.organization.slug}.portal.docera.test/ativar?token=`,
      ),
    ).toBe(true);
    const raw = new URL(link).searchParams.get('token')!;
    expect(hashPortalToken(raw)).toBe(tokens[0].tokenHash);
  });

  it('rejects inviting an active account', async () => {
    const s = await setupPortalOrg();
    await createCustomerAccount({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      status: 'active',
    });
    await expect(useCase.execute(params(s))).rejects.toThrow(
      new ConflictException('Este cliente já tem acesso ao portal'),
    );
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('re-invites a disabled account: invited, password cleared, new token', async () => {
    const s = await setupPortalOrg();
    const old = await createCustomerAccount({
      organizationId: s.organization.id,
      customerId: s.customer.id,
      status: 'disabled',
    });
    expect(old.passwordHash).not.toBeNull();
    const before = (await CustomerAccount.findByPk(old.id))!
      .lastPasswordChangedAt;
    await new Promise((r) => setTimeout(r, 20));

    const result = await useCase.execute(
      params(s, { email: 'novo@example.com' }),
    );

    expect(result.status).toBe('invited');
    expect(result.email).toBe('novo@example.com');
    const account = await CustomerAccount.findByPk(old.id);
    expect(account?.status).toBe('invited');
    expect(account?.passwordHash).toBeNull();
    expect(account?.activatedAt).toBeNull();
    expect(account?.failedLoginCount).toBe(0);
    expect(account?.lockedUntil).toBeNull();
    expect(account?.lastPasswordChangedAt).not.toBeNull();
    expect(account?.lastPasswordChangedAt?.getTime()).not.toBe(
      before?.getTime(),
    );
    expect(
      await CustomerAccountToken.count({
        where: { customerAccountId: old.id, usedAt: null },
      }),
    ).toBe(1);
    expect(sendSpy).toHaveBeenCalledTimes(1);
  });

  it('re-inviting an invited account invalidates its previous token', async () => {
    const s = await setupPortalOrg();
    await useCase.execute(params(s));
    await useCase.execute(params(s));
    const account = await CustomerAccount.findOne({
      where: { customerId: s.customer.id },
    });
    const tokens = await CustomerAccountToken.findAll({
      where: { customerAccountId: account!.id },
    });
    expect(tokens).toHaveLength(2);
    expect(tokens.filter((t) => !t.usedAt)).toHaveLength(1);
  });

  it('emails in the customer language, else the organization default', async () => {
    // No language of its own in an English organization: English
    const s = await setupPortalOrg();
    await s.organization.update({ defaultLanguage: 'en' });
    await useCase.execute(params(s));
    expect(sendSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        locale: 'en',
        subject: `${s.organization.name} has invited you to the client portal`,
      }),
    );

    // The customer's own language wins over the organization's
    const t = await setupPortalOrg();
    await t.organization.update({ defaultLanguage: 'en' });
    await t.customer.update({ language: 'pt-BR' });
    await useCase.execute(params(t));
    expect(sendSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        locale: 'pt-BR',
        subject: `${t.organization.name} convidou você para o portal do cliente`,
      }),
    );
  });
});
