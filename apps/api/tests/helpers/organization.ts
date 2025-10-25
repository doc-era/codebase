import { randomUUID } from 'node:crypto';
import { createOrganization } from '../factories/organization.factory';
import { createUser } from '../factories/user.factory';
import { createOrganizationMember } from '../factories/organizationMember.factory';
import { createOrganizationPermissionSet } from '../factories/organizationPermissionSet.factory';
import { createOrganizationPermission } from '../factories/organizationPermission.factory';
import { appendPermissionToPermissionSet } from '../factories/organizationPermissionSetPermissions.factory';
import { appendMemberToPermissionSet } from '../factories/organizationMemberPermissionSet.factory';
import OrganizationMember from '../../src/database/models/organization-member.model';
import OrganizationPermissionSet from '../../src/database/models/organization-permission-set.model';

export const generateUniqueOrgName = (prefix: string = 'Test Org') =>
  `${prefix} ${randomUUID()}`;

export const generateUniqueDepartmentName = (prefix: string = 'Department') =>
  `${prefix} ${randomUUID()}`;

export const createOrgWithMembers = async ({
  memberCount = 3,
  organizationData,
  userData,
}: {
  memberCount?: number;
  organizationData?: any;
  userData?: any;
} = {}) => {
  const organization = await createOrganization({
    data: organizationData,
  });

  const members = [];
  for (let i = 0; i < memberCount; i++) {
    const user = await createUser({
      data: {
        ...userData,
        email: `${randomUUID()}@test.com`,
      },
    });

    const member = await createOrganizationMember({
      data: {
        organizationId: organization.id,
        userId: user.id,
        isActive: true,
        joinedAt: new Date(),
      },
    });

    members.push({ user, member });
  }

  return { organization, members };
};

export const createOrgWithPermissionSets = async ({
  permissionSetCount = 3,
  organizationData,
  permissionSetData,
}: {
  permissionSetCount?: number;
  organizationData?: any;
  permissionSetData?: any;
} = {}) => {
  const organization = await createOrganization({
    data: organizationData,
  });

  const permissionSets = [];
  for (let i = 0; i < permissionSetCount; i++) {
    const permissionSet = await createOrganizationPermissionSet({
      data: {
        ...permissionSetData,
        organizationId: organization.id,
        name: `Permission Set ${i + 1}`,
      },
    });

    permissionSets.push(permissionSet);
  }

  return { organization, permissionSets };
};

export const createOrgWithMembersAndPermissionSets = async ({
  memberCount = 2,
  permissionSetCount = 2,
  organizationData,
  userData,
  permissionSetData,
}: {
  memberCount?: number;
  permissionSetCount?: number;
  organizationData?: any;
  userData?: any;
  permissionSetData?: any;
} = {}) => {
  const organization = await createOrganization({
    data: organizationData,
  });

  // Create members
  const members = [];
  for (let i = 0; i < memberCount; i++) {
    const user = await createUser({
      data: {
        ...userData,
        email: `${randomUUID()}@test.com`,
      },
    });

    const member = await createOrganizationMember({
      data: {
        organizationId: organization.id,
        userId: user.id,
        isActive: true,
        joinedAt: new Date(),
      },
    });

    members.push({ user, member });
  }

  // Create permission sets
  const permissionSets = [];
  for (let i = 0; i < permissionSetCount; i++) {
    const permissionSet = await createOrganizationPermissionSet({
      data: {
        ...permissionSetData,
        organizationId: organization.id,
        name: `Permission Set ${i + 1}`,
      },
    });

    permissionSets.push(permissionSet);
  }

  return { organization, members, permissionSets };
};

export const createOrgWithPermissions = async ({
  permissionCount = 3,
  organizationData,
  permissionData,
}: {
  permissionCount?: number;
  organizationData?: any;
  permissionData?: any;
} = {}) => {
  const organization = await createOrganization({
    data: organizationData,
  });

  const permissions = [];
  for (let i = 0; i < permissionCount; i++) {
    const permission = await createOrganizationPermission({
      data: {
        ...permissionData,
        name: `Permission ${i + 1}`,
        resource: `resource_${i + 1}`,
        action: `action_${i + 1}`,
      },
    });

    permissions.push(permission);
  }

  return { organization, permissions };
};

export const assignMemberToPermissionSet = async ({
  member,
  permissionSet,
}: {
  member: OrganizationMember;
  permissionSet: OrganizationPermissionSet;
}) => {
  return await appendMemberToPermissionSet({
    member,
    permissionSet,
  });
};

export const assignPermissionToPermissionSet = async ({
  permission,
  permissionSet,
}: {
  permission: any;
  permissionSet: OrganizationPermissionSet;
}) => {
  return await appendPermissionToPermissionSet({
    permission,
    permissionSet,
  });
};
