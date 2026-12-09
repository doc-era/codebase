import Organization, {
  OrganizationAttributes,
} from '../../src/database/models/organization.model';

let slugCounter = 0;

/** Unique, valid slug for test organizations (the column is NOT NULL). */
export const uniqueTestSlug = () =>
  `org-${Date.now().toString(36)}-${(slugCounter++).toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`.slice(0, 40);

export const buildOrganization = ({
  data,
}: {
  data?: Partial<OrganizationAttributes>;
} = {}) => {
  return Organization.build({
    name: 'Test Organization',
    slug: uniqueTestSlug(),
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
