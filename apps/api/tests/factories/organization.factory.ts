import Organization, {
  OrganizationAttributes,
} from '../../src/database/models/organization.model';

export const buildOrganization = ({
  data,
}: {
  data?: Partial<OrganizationAttributes>;
} = {}) => {
  return Organization.build({
    name: 'Test Organization',
    isActive: true,
    metadata: {},
    storageBytes: 0,
    lastStorageSyncAt: null,
    ...data,
  });
};

export const createOrganization = async ({
  data,
}: {
  data?: Partial<OrganizationAttributes>;
} = {}): Promise<Organization> => {
  return await buildOrganization({ data }).save();
};
