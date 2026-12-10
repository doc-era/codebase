import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createCustomer } from '../../../../../../../tests/factories/customer.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';

export const VALID_CPF = '52998224725';
export const VALID_CNPJ = '11222333000181';

/** Organization with the portal enabled, a member and one customer. */
export async function setupPortalOrg({
  portalEnabled = true,
  document = VALID_CPF as string | null,
}: { portalEnabled?: boolean; document?: string | null } = {}) {
  const organization = await createOrganizationWithCustomerProduct({
    data: { name: generateUniqueOrgName() },
  });
  await CustomerSettings.create({
    organizationId: organization.id,
    clientFoldersEnabled: true,
    portalEnabled,
  } as any);
  const user = await createUser({
    data: { email: generateUniqueEmail('user') },
  });
  const member = await createOrganizationMember({
    data: { organizationId: organization.id, userId: user.id },
  });
  const customer = await createCustomer({
    data: {
      organizationId: organization.id,
      name: 'Cliente Teste',
      document,
      createdByMemberId: member.id,
    },
  });
  return { organization, user, member, customer };
}
