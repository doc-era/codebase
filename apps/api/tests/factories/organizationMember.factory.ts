import OrganizationMember, {
  OrganizationMemberAttributes,
} from '../../src/database/models/organization-member.model';

export const buildOrganizationMember = ({
  data,
}: {
  data?: Partial<OrganizationMemberAttributes>;
}) => {
  return OrganizationMember.build({
    organizationId: data?.organizationId,
    userId: data?.userId,
    isActive: data?.isActive,
    joinedAt: data?.joinedAt,
  });
};

export const createOrganizationMember = async ({
  data,
}: {
  data?: Partial<OrganizationMemberAttributes>;
}): Promise<OrganizationMember> => {
  return await buildOrganizationMember({ data }).save();
};
