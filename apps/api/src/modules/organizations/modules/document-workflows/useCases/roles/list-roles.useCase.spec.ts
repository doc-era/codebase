import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { ListRolesUseCase } from './list-roles.useCase';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createOrganizationMemberRole } from '../../../../../../../tests/factories/organizationMemberRole.factory';

describe('ListRolesUseCase', () => {
  let module: TestingModule;
  let useCase: ListRolesUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListRolesUseCase],
    }).compile();

    useCase = module.get<ListRolesUseCase>(ListRolesUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all active roles', async () => {
      const organization = await createOrganization();

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Role 1',
          isSystemRole: true,
        },
      });

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Role 2',
          isSystemRole: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
      });

      expect(result.roles).toHaveLength(2);
      expect(result.roles[0].name).toBe('Role 1');
      expect(result.roles[0].isSystemRole).toBe(true);
      expect(result.roles[0].membersCount).toBe(0);
      expect(result.roles[1].name).toBe('Role 2');
      expect(result.roles[1].isSystemRole).toBe(false);
      expect(result.roles[1].membersCount).toBe(0);
    });

    it('should filter out inactive roles by default', async () => {
      const organization = await createOrganization();

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Active Role',
          isActive: true,
        },
      });

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Inactive Role',
          isActive: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
      });

      expect(result.roles).toHaveLength(1);
      expect(result.roles[0].name).toBe('Active Role');
    });

    it('should include inactive roles when requested', async () => {
      const organization = await createOrganization();

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Active Role',
          isActive: true,
        },
      });

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Inactive Role',
          isActive: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        includeInactive: true,
      });

      expect(result.roles).toHaveLength(2);
    });

    it('should return system roles first, then alphabetically', async () => {
      const organization = await createOrganization();

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Zebra Custom',
          isSystemRole: false,
        },
      });

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Alpha System',
          isSystemRole: true,
        },
      });

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Beta Custom',
          isSystemRole: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
      });

      expect(result.roles[0].name).toBe('Alpha System');
      expect(result.roles[0].isSystemRole).toBe(true);
      expect(result.roles[1].name).toBe('Beta Custom');
      expect(result.roles[2].name).toBe('Zebra Custom');
    });

    it('should only return roles from specified organization', async () => {
      const org1 = await createOrganization({ data: { name: 'Org 1' } });
      const org2 = await createOrganization({ data: { name: 'Org 2' } });

      await createOrganizationRole({
        data: {
          organizationId: org1.id,
          name: 'Org 1 Role',
        },
      });

      await createOrganizationRole({
        data: {
          organizationId: org2.id,
          name: 'Org 2 Role',
        },
      });

      const result = await useCase.execute({
        organizationId: org1.id,
      });

      expect(result.roles).toHaveLength(1);
      expect(result.roles[0].name).toBe('Org 1 Role');
    });

    it('should return empty array when no roles exist', async () => {
      const organization = await createOrganization();

      const result = await useCase.execute({
        organizationId: organization.id,
      });

      expect(result.roles).toEqual([]);
    });

    it('should count members assigned to each role', async () => {
      const organization = await createOrganization();

      const role1 = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Role 1',
        },
      });

      const role2 = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Role 2',
        },
      });

      // Create 3 active members
      const user1 = await createUser();
      const user2 = await createUser();
      const user3 = await createUser();

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user1.id,
          isActive: true,
        },
      });

      const member2 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user2.id,
          isActive: true,
        },
      });

      const member3 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user3.id,
          isActive: true,
        },
      });

      // Create an inactive member (should not be counted)
      const user4 = await createUser();
      const member4 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user4.id,
          isActive: false,
        },
      });

      // Assign members to roles
      // Role 1 should have 2 active members
      await createOrganizationMemberRole({
        data: {
          organizationMemberId: member1.id,
          organizationRoleId: role1.id,
          assignedByMemberId: member1.id,
        },
      });

      await createOrganizationMemberRole({
        data: {
          organizationMemberId: member2.id,
          organizationRoleId: role1.id,
          assignedByMemberId: member1.id,
        },
      });

      // Assign inactive member to role1 (should not be counted)
      await createOrganizationMemberRole({
        data: {
          organizationMemberId: member4.id,
          organizationRoleId: role1.id,
          assignedByMemberId: member1.id,
        },
      });

      // Role 2 should have 1 active member
      await createOrganizationMemberRole({
        data: {
          organizationMemberId: member3.id,
          organizationRoleId: role2.id,
          assignedByMemberId: member1.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
      });

      expect(result.roles).toHaveLength(2);

      const resultRole1 = result.roles.find((r) => r.id === role1.id);
      const resultRole2 = result.roles.find((r) => r.id === role2.id);

      expect(resultRole1).toBeDefined();
      expect(resultRole1!.membersCount).toBe(2);

      expect(resultRole2).toBeDefined();
      expect(resultRole2!.membersCount).toBe(1);
    });
  });
});
