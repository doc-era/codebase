import OrganizationRole, {
  OrganizationRoleAttributes,
} from '../../src/database/models/organization-role.model';

export const buildOrganizationRole = ({
  data,
}: {
  data?: Partial<OrganizationRoleAttributes>;
} = {}) => {
  return OrganizationRole.build({
    organizationId: data?.organizationId || '',
    name: 'Test Role',
    description: 'Test role description',
    isSystemRole: false,
    isActive: true,
    ...data,
  });
};

export const createOrganizationRole = async ({
  data,
}: {
  data?: Partial<OrganizationRoleAttributes>;
} = {}): Promise<OrganizationRole> => {
  return await buildOrganizationRole({ data }).save();
};
