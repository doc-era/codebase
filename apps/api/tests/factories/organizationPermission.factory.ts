import OrganizationPermission, {
  OrganizationPermissionAttributes,
} from '../../src/database/models/organization-permission.model';

export const buildOrganizationPermission = ({
  data,
}: {
  data?: Partial<OrganizationPermissionAttributes>;
}) => {
  return OrganizationPermission.build({
    name: 'Test Permission',
    description: 'Test Permission Description',
    resource: 'test',
    action: 'test',
    ...data,
  });
};

export const createOrganizationPermission = async ({
  data,
}: {
  data?: Partial<OrganizationPermissionAttributes>;
}) => {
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
