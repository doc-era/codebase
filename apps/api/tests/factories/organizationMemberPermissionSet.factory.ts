import OrganizationMemberPermissionSet from '../../src/database/models/organization-member-permission-set.model';
import OrganizationMember from '../../src/database/models/organization-member.model';
import OrganizationPermissionSet from '../../src/database/models/organization-permission-set.model';

export const appendMemberToPermissionSet = async ({
  member,
  permissionSet,
}: {
  member: OrganizationMember;
  permissionSet: OrganizationPermissionSet;
}) => {
  return await OrganizationMemberPermissionSet.create({
    memberId: member.id,
    permissionSetId: permissionSet.id,
  });
};
