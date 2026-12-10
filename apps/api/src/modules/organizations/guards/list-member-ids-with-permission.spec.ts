import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createOrganizationPermissionSet } from '../../../../tests/factories/organizationPermissionSet.factory';
import { createOrganizationPermission } from '../../../../tests/factories/organizationPermission.factory';
import { appendMemberToPermissionSet } from '../../../../tests/factories/organizationMemberPermissionSet.factory';
import { appendPermissionToPermissionSet } from '../../../../tests/factories/organizationPermissionSetPermissions.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import Organization from '../../../database/models/organization.model';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import { listMemberIdsWithPermission } from './list-member-ids-with-permission';

describe('listMemberIdsWithPermission', () => {
  let module: TestingModule;

  beforeAll(async () => {
    module = await createTestModuleBuilder().compile();
  });

  afterAll(async () => {
    await module.close();
  });

  const PERMISSION = 'customers.portal_share';

  const memberIn = async (organization: Organization, isActive = true) => {
    const user = await createUser({
      data: { email: generateUniqueEmail('member') },
    });
    return createOrganizationMember({
      data: { organizationId: organization.id, userId: user.id, isActive },
    });
  };

  const setWith = async (
    organization: Organization,
    permissionNames: string[],
    data: Partial<OrganizationPermissionSet> = {},
  ) => {
    const set = await createOrganizationPermissionSet({
      organization,
      data: { name: `Conjunto ${Math.random()}`, ...data } as any,
    });
    for (const name of permissionNames) {
      const permission = await createOrganizationPermission({
        data: { name },
      });
      await appendPermissionToPermissionSet({ permissionSet: set, permission });
    }
    return set;
  };

  it('lists the active members whose active, live permission sets grant it', async () => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    const granting = await setWith(organization, [
      PERMISSION,
      'customers.read',
    ]);
    const other = await setWith(organization, ['customers.read']);
    const inactiveSet = await setWith(organization, [PERMISSION], {
      isActive: false,
    });
    const deletedSet = await setWith(organization, [PERMISSION]);
    await deletedSet.destroy();

    const yes = await memberIn(organization);
    const twice = await memberIn(organization);
    const inactiveMember = await memberIn(organization, false);
    const withoutIt = await memberIn(organization);
    const viaInactiveSet = await memberIn(organization);
    const viaDeletedSet = await memberIn(organization);
    const noSets = await memberIn(organization);
    await appendMemberToPermissionSet({ member: yes, permissionSet: granting });
    await appendMemberToPermissionSet({
      member: twice,
      permissionSet: granting,
    });
    await appendMemberToPermissionSet({
      member: twice,
      permissionSet: await setWith(organization, [PERMISSION]),
    });
    await appendMemberToPermissionSet({
      member: inactiveMember,
      permissionSet: granting,
    });
    await appendMemberToPermissionSet({
      member: withoutIt,
      permissionSet: other,
    });
    await appendMemberToPermissionSet({
      member: viaInactiveSet,
      permissionSet: inactiveSet,
    });
    await appendMemberToPermissionSet({
      member: viaDeletedSet,
      permissionSet: deletedSet,
    });

    // Another organization's member holding the same permission
    const otherOrg = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    await appendMemberToPermissionSet({
      member: await memberIn(otherOrg),
      permissionSet: await setWith(otherOrg, [PERMISSION]),
    });

    const ids = await listMemberIdsWithPermission(organization.id, PERMISSION);

    expect(ids.sort()).toEqual([yes.id, twice.id].sort());
    expect(ids).not.toContain(noSets.id);
  });

  it('returns an empty list when nobody has it', async () => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    await memberIn(organization);
    expect(
      await listMemberIdsWithPermission(organization.id, PERMISSION),
    ).toEqual([]);
  });
});
