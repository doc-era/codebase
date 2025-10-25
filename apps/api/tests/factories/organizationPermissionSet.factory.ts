import OrganizationPermissionSet, {
  OrganizationPermissionSetAttributes,
} from '../../src/database/models/organization-permission-set.model';
import Organization from '../../src/database/models/organization.model';
import { createOrganization } from './organization.factory';

export const buildOrganizationPermissionSet = ({
  data,
}: {
  data?: Partial<OrganizationPermissionSetAttributes>;
} = {}) => {
  return OrganizationPermissionSet.build({
    organizationId: data?.organizationId,
    name: 'Test Permission Set',
    description: 'Test Permission Set Description',
    isActive: true,
    ...data,
  });
};

export const createOrganizationPermissionSet = async ({
  data,
  organization,
}: {
  data?: Partial<OrganizationPermissionSetAttributes>;
  organization?: Organization;
}) => {
  let organizationId = organization?.id;

  if (!organizationId) {
    const createdOrganization = await createOrganization({
      data: { name: 'Test Organization' },
    });
    organizationId = createdOrganization.id;
  }

  return await buildOrganizationPermissionSet({
    data: { ...data, organizationId },
  }).save();
};
