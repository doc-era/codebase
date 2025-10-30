import OrganizationMemberRole, {
  OrganizationMemberRoleAttributes,
} from '../../src/database/models/organization-member-role.model';

export const buildOrganizationMemberRole = ({
  data,
}: {
  data?: Partial<OrganizationMemberRoleAttributes>;
}) => {
  return OrganizationMemberRole.build({
    organizationMemberId: data?.organizationMemberId || '',
    organizationRoleId: data?.organizationRoleId || '',
    assignedByMemberId: data?.assignedByMemberId || '',
    assignedAt: data?.assignedAt || new Date(),
    ...data,
  });
};

export const createOrganizationMemberRole = async ({
  data,
}: {
  data?: Partial<OrganizationMemberRoleAttributes>;
}): Promise<OrganizationMemberRole> => {
  return await buildOrganizationMemberRole({ data }).save();
};
