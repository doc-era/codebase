import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import {
  createSignatureRequestScenario,
  createExternalSigner,
} from '../../../../../../tests/helpers/signature-request';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';
import { createCustomerAccount } from '../../../../../../tests/factories/customerAccount.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import CustomerSettings from '../../../../../database/models/customer-settings.model';
import Organization from '../../../../../database/models/organization.model';
import { resolveSignerLink } from './signer-link';

const FRONTEND = 'https://app.test';

describe('resolveSignerLink', () => {
  let module: TestingModule;
  const previousDomain = process.env.PORTAL_BASE_DOMAIN;

  beforeAll(async () => {
    module = await createTestModuleBuilder({ providers: [] }).compile();
  });

  afterAll(async () => {
    await module.close();
  });

  beforeEach(() => {
    process.env.PORTAL_BASE_DOMAIN = 'portal.test';
  });

  afterEach(() => {
    if (previousDomain === undefined) delete process.env.PORTAL_BASE_DOMAIN;
    else process.env.PORTAL_BASE_DOMAIN = previousDomain;
  });

  const setup = async ({
    accountStatus = 'active',
    portalEnabled = true,
    isActive = true,
    withAccount = true,
    accountEmail,
    signerEmail,
  }: {
    accountStatus?: 'invited' | 'active' | 'disabled';
    portalEnabled?: boolean;
    isActive?: boolean;
    withAccount?: boolean;
    accountEmail?: string;
    signerEmail?: string;
  } = {}) => {
    const email = generateUniqueEmail('cliente');
    const request = await createSignatureRequestScenario();
    const member = await createOrganizationMember({
      data: {
        organizationId: request.organizationId,
        userId: (
          await createUser({ data: { email: generateUniqueEmail('m') } })
        ).id,
      },
    });
    const customer = await createCustomer({
      data: {
        organizationId: request.organizationId,
        createdByMemberId: member.id,
        isActive,
      },
    });
    if (withAccount) {
      await createCustomerAccount({
        organizationId: request.organizationId,
        customerId: customer.id,
        status: accountStatus,
        email: accountEmail ?? email,
      });
    }
    await CustomerSettings.create({
      organizationId: request.organizationId,
      portalEnabled,
    } as any);
    const signer = await createExternalSigner(request, {
      customerId: customer.id,
      email: signerEmail ?? email,
    });
    const org = await Organization.findByPk(request.organizationId);
    return { request, signer, customer, slug: org!.slug };
  };

  it('links to the portal for a client with an active account', async () => {
    const { signer, slug } = await setup();
    await expect(
      resolveSignerLink(signer, 'sign', undefined, FRONTEND),
    ).resolves.toBe(`https://${slug}.portal.test/assinaturas`);
    await expect(
      resolveSignerLink(signer, 'download', undefined, FRONTEND),
    ).resolves.toBe(`https://${slug}.portal.test/documentos`);
  });

  it('links to the portal when the signer email matches the account email ignoring case and spaces', async () => {
    const { signer, slug } = await setup({
      accountEmail: 'ana.cliente@example.com',
      signerEmail: '  Ana.Cliente@Example.COM ',
    });
    await expect(
      resolveSignerLink(signer, 'sign', undefined, FRONTEND),
    ).resolves.toBe(`https://${slug}.portal.test/assinaturas`);
  });

  it('uses the token links when the signer email is not the account email', async () => {
    const { signer } = await setup({
      accountEmail: 'ana.cliente@example.com',
      signerEmail: 'outra.pessoa@example.com',
    });
    await expect(
      resolveSignerLink(signer, 'sign', undefined, FRONTEND),
    ).resolves.toBe(`${FRONTEND}/sign/${signer.accessToken}`);
    await expect(
      resolveSignerLink(signer, 'download', undefined, FRONTEND),
    ).resolves.toBe(`${FRONTEND}/download/${signer.accessToken}`);
  });

  it('uses the token links for a signer without a customer', async () => {
    const request = await createSignatureRequestScenario();
    const signer = await createExternalSigner(request);
    await expect(
      resolveSignerLink(signer, 'sign', undefined, FRONTEND),
    ).resolves.toBe(`${FRONTEND}/sign/${signer.accessToken}`);
    await expect(
      resolveSignerLink(signer, 'download', undefined, FRONTEND),
    ).resolves.toBe(`${FRONTEND}/download/${signer.accessToken}`);
  });

  it.each([
    ['invited account', { accountStatus: 'invited' as const }],
    ['disabled account', { accountStatus: 'disabled' as const }],
    ['no account', { withAccount: false }],
    ['portal disabled for the org', { portalEnabled: false }],
    ['inactive customer', { isActive: false }],
  ])('falls back to the token link: %s', async (_name, opts) => {
    const { signer } = await setup(opts);
    await expect(
      resolveSignerLink(signer, 'sign', undefined, FRONTEND),
    ).resolves.toBe(`${FRONTEND}/sign/${signer.accessToken}`);
  });

  it('falls back to the token link for a soft-deleted customer', async () => {
    const { signer, customer } = await setup();
    await customer.update({ deletedAt: new Date() });
    await expect(
      resolveSignerLink(signer, 'sign', undefined, FRONTEND),
    ).resolves.toBe(`${FRONTEND}/sign/${signer.accessToken}`);
  });

  it('does not use an account that belongs to another organization', async () => {
    const { signer, customer, request } = await setup({ withAccount: false });
    const other = await createSignatureRequestScenario();
    expect(request.organizationId).not.toBe(other.organizationId);
    // The portal is enabled in the signer's org, but the account row is
    // registered under a different organization.
    await createCustomerAccount({
      organizationId: other.organizationId,
      customerId: customer.id,
    });
    await expect(
      resolveSignerLink(signer, 'sign', undefined, FRONTEND),
    ).resolves.toBe(`${FRONTEND}/sign/${signer.accessToken}`);
  });

  it('falls back to the token link when PORTAL_BASE_DOMAIN is unset', async () => {
    const { signer } = await setup();
    delete process.env.PORTAL_BASE_DOMAIN;
    await expect(
      resolveSignerLink(signer, 'sign', undefined, FRONTEND),
    ).resolves.toBe(`${FRONTEND}/sign/${signer.accessToken}`);
  });
});
