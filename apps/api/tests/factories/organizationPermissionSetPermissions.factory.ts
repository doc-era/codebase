import OrganizationPermissionSetPermission from '../../src/database/models/organization-permission-set-permission.model';
import OrganizationPermissionSet from '../../src/database/models/organization-permission-set.model';
import OrganizationPermission from '../../src/database/models/organization-permission.model';

export const appendPermissionToPermissionSet = async ({
  permissionSet,
  permission,
}: {
  permissionSet: OrganizationPermissionSet;
  permission: OrganizationPermission;
}) => {
  return await OrganizationPermissionSetPermission.create({
    permissionSetId: permissionSet.id,
    permissionId: permission.id,
  });
};
