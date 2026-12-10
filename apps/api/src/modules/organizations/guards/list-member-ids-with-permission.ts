import { Transaction } from 'sequelize';
import OrganizationMember from '../../../database/models/organization-member.model';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import OrganizationPermission from '../../../database/models/organization-permission.model';

/**
 * Ids of the organization's active members holding `permission` through an
 * active (and not deleted) permission set — the same resolution as
 * getMemberPermissionNames / OrganizationPermissionsGuard.
 */
export async function listMemberIdsWithPermission(
  organizationId: string,
  permission: string,
  transaction?: Transaction,
): Promise<string[]> {
  const members = await OrganizationMember.findAll({
    where: { organizationId, isActive: true },
    attributes: ['id'],
    include: [
      {
        model: OrganizationPermissionSet,
        as: 'permissionSets',
        where: { isActive: true },
        required: true,
        attributes: [],
        through: { attributes: [] },
        include: [
          {
            model: OrganizationPermission,
            as: 'permissions',
            where: { name: permission },
            required: true,
            attributes: [],
            through: { attributes: [] },
          },
        ],
      },
    ],
    transaction,
  });
  return [...new Set(members.map((m) => m.id))];
}
