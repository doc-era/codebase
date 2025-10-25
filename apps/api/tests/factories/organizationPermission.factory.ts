import { randomUUID } from 'node:crypto';
import OrganizationPermission, {
  OrganizationPermissionAttributes,
} from '../../src/database/models/organization-permission.model';

export const buildOrganizationPermission = ({
  data,
}: {
  data?: Partial<OrganizationPermissionAttributes>;
}) => {
  return OrganizationPermission.build({
    name: `${randomUUID()}`,
    description: 'Test Permission Description',
    resource: `${randomUUID()}`,
    action: `${randomUUID()}`,
    ...data,
  });
};

export const createOrganizationPermission = async ({
  data,
}: {
  data?: Partial<OrganizationPermissionAttributes>;
} = {}) => {
  const existingPermission = await OrganizationPermission.findOne({
    where: {
      name: data?.name,
    },
  });

  if (existingPermission) {
    return existingPermission;
  }

  return await buildOrganizationPermission({ data }).save();
};
