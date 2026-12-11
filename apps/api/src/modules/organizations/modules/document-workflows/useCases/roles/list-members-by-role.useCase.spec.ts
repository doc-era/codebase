import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { ListMembersByRoleUseCase } from './list-members-by-role.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import OrganizationMemberRole from '../../../../../../database/models/organization-member-role.model';
import { randomUUID } from 'node:crypto';

describe('ListMembersByRoleUseCase', () => {
  let module: TestingModule;
  let useCase: ListMembersByRoleUseCase;
  let sequelize: Sequelize;
  let memberRoleModel: typeof OrganizationMemberRole;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListMembersByRoleUseCase],
    }).compile();

    useCase = module.get<ListMembersByRoleUseCase>(ListMembersByRoleUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    memberRoleModel = sequelize.models
      .OrganizationMemberRole as typeof OrganizationMemberRole;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all members with a specific role', async () => {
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

      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Test Role' },
      });

      await memberRoleModel.create({
        organizationMemberId: member1.id,
        organizationRoleId: role.id,
        assignedByMemberId: assignedByMember.id,
        assignedAt: new Date(),
      });
      await memberRoleModel.create({
        organizationMemberId: member2.id,
        organizationRoleId: role.id,
        assignedByMemberId: assignedByMember.id,
        assignedAt: new Date(),
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        roleId: role.id,
      });

      expect(result.role.id).toBe(role.id);
      expect(result.role.name).toBe('Test Role');
      expect(result.members).toHaveLength(2);
    });

    it('should return empty array when no members have the role', async () => {
      const organization = await createOrganization();
      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Test Role' },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        roleId: role.id,
      });

      expect(result.members).toEqual([]);
    });

    it('should return member details including user information', async () => {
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
        data: { organizationId: organization.id, name: 'Test Role' },
      });

      await memberRoleModel.create({
        organizationMemberId: member.id,
        organizationRoleId: role.id,
        assignedByMemberId: assignedByMember.id,
        assignedAt: new Date(),
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        roleId: role.id,
      });

      expect(result.members).toHaveLength(1);
      expect(result.members[0]).toMatchObject({
        id: member.id,
        userId: user.id,
        user: {
          id: user.id,
          email: user.email,
        },
      });
      expect(result.members[0].assignedAt).toBeDefined();
    });

    it('should not include members from other roles', async () => {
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
        roleId: role1.id,
      });

      expect(result.members).toHaveLength(1);
      expect(result.members[0].id).toBe(member1.id);
    });

    it('should only return active members', async () => {
      const organization = await createOrganization();
      const activeUser = await createUser();
      const inactiveUser = await createUser();
      const assignedByUser = await createUser();

      const activeMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: activeUser.id,
          isActive: true,
        },
      });
      const inactiveMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: inactiveUser.id,
          isActive: false,
        },
      });
      const assignedByMember = await createOrganizationMember({
        data: { organizationId: organization.id, userId: assignedByUser.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Test Role' },
      });

      await memberRoleModel.create({
        organizationMemberId: activeMember.id,
        organizationRoleId: role.id,
        assignedByMemberId: assignedByMember.id,
        assignedAt: new Date(),
      });
      await memberRoleModel.create({
        organizationMemberId: inactiveMember.id,
        organizationRoleId: role.id,
        assignedByMemberId: assignedByMember.id,
        assignedAt: new Date(),
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        roleId: role.id,
      });

      expect(result.members).toHaveLength(1);
      expect(result.members[0].id).toBe(activeMember.id);
    });
  });

  describe('Failure Cases', () => {
    it('should throw NotFoundException when role does not exist', async () => {
      const organization = await createOrganization();

      await expect(
        useCase.execute({
          organizationId: organization.id,
          roleId: randomUUID(),
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.workflows.roleNotFound',
      });
    });
  });
});
