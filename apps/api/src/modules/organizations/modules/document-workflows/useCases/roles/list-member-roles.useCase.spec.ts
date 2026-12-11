import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { ListMemberRolesUseCase } from './list-member-roles.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import OrganizationMemberRole from '../../../../../../database/models/organization-member-role.model';
import { randomUUID } from 'node:crypto';

describe('ListMemberRolesUseCase', () => {
  let module: TestingModule;
  let useCase: ListMemberRolesUseCase;
  let sequelize: Sequelize;
  let memberRoleModel: typeof OrganizationMemberRole;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListMemberRolesUseCase],
    }).compile();

    useCase = module.get<ListMemberRolesUseCase>(ListMemberRolesUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    memberRoleModel = sequelize.models
      .OrganizationMemberRole as typeof OrganizationMemberRole;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all roles for a member', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const assignedByUser = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const assignedByMember = await createOrganizationMember({
        data: { organizationId: organization.id, userId: assignedByUser.id },
      });

      const role1 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 1' },
      });
      const role2 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 2' },
      });

      await memberRoleModel.create({
        organizationMemberId: member.id,
        organizationRoleId: role1.id,
        assignedByMemberId: assignedByMember.id,
        assignedAt: new Date(),
      });
      await memberRoleModel.create({
        organizationMemberId: member.id,
        organizationRoleId: role2.id,
        assignedByMemberId: assignedByMember.id,
        assignedAt: new Date(),
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });

      expect(result.roles).toHaveLength(2);
      expect(result.roles.map((r) => r.name)).toContain('Role 1');
      expect(result.roles.map((r) => r.name)).toContain('Role 2');
    });

    it('should return empty array when member has no roles', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });

      expect(result.roles).toEqual([]);
    });

    it('should return roles with complete information', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const assignedByUser = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const assignedByMember = await createOrganizationMember({
        data: { organizationId: organization.id, userId: assignedByUser.id },
      });

      const role = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Test Role',
          description: 'Test Description',
          isSystemRole: true,
          isActive: true,
        },
      });

      await memberRoleModel.create({
        organizationMemberId: member.id,
        organizationRoleId: role.id,
        assignedByMemberId: assignedByMember.id,
        assignedAt: new Date(),
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
      });

      expect(result.roles).toHaveLength(1);
      expect(result.roles[0]).toMatchObject({
        id: role.id,
        name: 'Test Role',
        description: 'Test Description',
        isSystemRole: true,
      });
      expect(result.roles[0].assignedAt).toBeDefined();
    });

    it('should not return roles from other members', async () => {
      const organization = await createOrganization();
      const user1 = await createUser();
      const user2 = await createUser();
      const assignedByUser = await createUser();

      const member1 = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user1.id },
      });
      const member2 = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user2.id },
      });
      const assignedByMember = await createOrganizationMember({
        data: { organizationId: organization.id, userId: assignedByUser.id },
      });

      const role1 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 1' },
      });
      const role2 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 2' },
      });

      // Assign role1 to member1
      await memberRoleModel.create({
        organizationMemberId: member1.id,
        organizationRoleId: role1.id,
        assignedByMemberId: assignedByMember.id,
        assignedAt: new Date(),
      });

      // Assign role2 to member2
      await memberRoleModel.create({
        organizationMemberId: member2.id,
        organizationRoleId: role2.id,
        assignedByMemberId: assignedByMember.id,
        assignedAt: new Date(),
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: member1.id,
      });

      expect(result.roles).toHaveLength(1);
      expect(result.roles[0].name).toBe('Role 1');
    });
  });

  describe('Failure Cases', () => {
    it('should throw NotFoundException when member does not exist', async () => {
      const organization = await createOrganization();

      await expect(
        useCase.execute({
          organizationId: organization.id,
          memberId: randomUUID(),
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.workflows.roleMemberNotFound',
      });
    });
  });
});
