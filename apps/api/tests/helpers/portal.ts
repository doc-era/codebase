import { createOrganizationWithCustomerProduct } from '../factories/organizationWithCustomerProduct.factory';
import { createUser } from '../factories/user.factory';
import { createOrganizationMember } from '../factories/organizationMember.factory';
import { createCustomer } from '../factories/customer.factory';
import { generateUniqueEmail } from '../helpers/email';
import { generateUniqueOrgName } from '../helpers/organization';
import CustomerSettings from '../../src/database/models/customer-settings.model';
import CustomerDocument from '../../src/database/models/customer-document.model';
import { createDocument } from '../factories/document.factory';
import { createDocumentVersion } from '../factories/documentVersion.factory';
import { createStorageFile } from '../factories/storageFile.factory';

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

/** Adds a new version (next versionNumber) to a document. */
export async function addDocumentVersion(
  s: { organization: { id: string }; user: { id: string } },
  documentId: string,
  versionNumber: number,
) {
  const storageFile = await createStorageFile({
    data: { organizationId: s.organization.id },
  });
  return createDocumentVersion({
    data: {
      documentId,
      storageFileId: storageFile.id,
      uploadedByUserId: s.user.id,
      versionNumber,
    },
  });
}

/** A document of the organization with one version, linked to the customer. */
export async function linkNewDocument(
  s: Awaited<ReturnType<typeof setupPortalOrg>>,
) {
  const document = await createDocument({
    data: { organizationId: s.organization.id, createdByUserId: s.user.id },
  });
  const v1 = await addDocumentVersion(s, document.id, 1);
  const link = await CustomerDocument.create({
    customerId: s.customer.id,
    documentId: document.id,
    linkedByMemberId: s.member.id,
  } as any);
  return { document, v1, link };
}
