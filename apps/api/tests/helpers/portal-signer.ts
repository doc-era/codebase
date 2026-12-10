import { createCustomer } from '../factories/customer.factory';
import { createCustomerAccount } from '../factories/customerAccount.factory';
import { createOrganizationMember } from '../factories/organizationMember.factory';
import { createUser } from '../factories/user.factory';
import { generateUniqueEmail } from './email';
import { createExternalSigner } from './signature-request';
import CustomerSettings from '../../src/database/models/customer-settings.model';
import Organization from '../../src/database/models/organization.model';
import { SignatureRequest } from '../../src/database/models/signature-request.model';
import { SignatureRequestSignerAttributes } from '../../src/database/models/signature-request-signer.model';

/**
 * Adds an external signer that is a client of the request's organization.
 * With `accountStatus: 'active'` (default) and the portal enabled, signing
 * emails link to the portal (the signer's email is the account's); any other combination keeps the token links.
 */
export const createClientSigner = async (
  request: SignatureRequest,
  {
    accountStatus = 'active',
    portalEnabled = true,
    data,
  }: {
    accountStatus?: 'invited' | 'active' | 'disabled' | null;
    portalEnabled?: boolean;
    data?: Partial<SignatureRequestSignerAttributes>;
  } = {},
) => {
  const user = await createUser({ data: { email: generateUniqueEmail('m') } });
  const member = await createOrganizationMember({
    data: { organizationId: request.organizationId, userId: user.id },
  });
  const customer = await createCustomer({
    data: {
      organizationId: request.organizationId,
      createdByMemberId: member.id,
    },
  });
  // The signer's email is the account's: only then do emails link to the
  // portal (resolveSignerLink)
  const email = data?.email ?? generateUniqueEmail('external');
  if (accountStatus) {
    await createCustomerAccount({
      organizationId: request.organizationId,
      customerId: customer.id,
      status: accountStatus,
      email,
    });
  }
  await CustomerSettings.upsert({
    organizationId: request.organizationId,
    portalEnabled,
  } as any);
  const signer = await createExternalSigner(request, {
    customerId: customer.id,
    ...data,
    email,
  });
  const organization = await Organization.findByPk(request.organizationId);
  return { signer, customer, slug: organization!.slug };
};

export const portalUrl = (slug: string, path: string) =>
  `https://${slug}.${process.env.PORTAL_BASE_DOMAIN}${path}`;
