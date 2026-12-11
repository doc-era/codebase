import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { AssignRoleToMemberUseCase } from './assign-role-to-member.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import OrganizationMemberRole from '../../../../../../database/models/organization-member-role.model';
import { randomUUID } from 'node:crypto';

describe('AssignRoleToMemberUseCase', () => {
  let module: TestingModule;
  let useCase: AssignRoleToMemberUseCase;
  let sequelize: Sequelize;
  let memberRoleModel: typeof OrganizationMemberRole;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [AssignRoleToMemberUseCase],
    }).compile();

    useCase = module.get<AssignRoleToMemberUseCase>(AssignRoleToMemberUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    memberRoleModel = sequelize.models
      .OrganizationMemberRole as typeof OrganizationMemberRole;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should assign single role to member', async () => {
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

      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        roleIds: [role.id],
        assignedByUserId: assignedByUser.id,
      });

      expect(result.success).toBe(true);
      expect(result.assignedRoles).toHaveLength(1);
      expect(result.assignedRoles[0].id).toBe(role.id);

      const memberRoles = await memberRoleModel.findAll({
        where: { organizationMemberId: member.id },
      });
      expect(memberRoles).toHaveLength(1);
      expect(memberRoles[0].organizationRoleId).toBe(role.id);
      expect(memberRoles[0].assignedByMemberId).toBe(assignedByMember.id);
    });

    it('should assign multiple roles to member', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const assignedByUser = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: assignedByUser.id },
      });

      const role1 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 1' },
      });
      const role2 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 2' },
      });
      const role3 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 3' },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        roleIds: [role1.id, role2.id, role3.id],
        assignedByUserId: assignedByUser.id,
      });

      expect(result.success).toBe(true);
      expect(result.assignedRoles).toHaveLength(3);

      const memberRoles = await memberRoleModel.findAll({
        where: { organizationMemberId: member.id },
      });
      expect(memberRoles).toHaveLength(3);
    });

    it('should skip already assigned roles', async () => {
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

      // Assign role1 first
      await memberRoleModel.create({
        organizationMemberId: member.id,
        organizationRoleId: role1.id,
        assignedByMemberId: assignedByMember.id,
        assignedAt: new Date(),
      });

      // Try to assign both roles
      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        roleIds: [role1.id, role2.id],
        assignedByUserId: assignedByUser.id,
        locale: 'en',
      });

      expect(result.success).toBe(true);
      // Returns all requested roles, but message indicates how many were actually assigned
      expect(result.assignedRoles).toHaveLength(2);
      expect(result.message).toBe('1 role assigned successfully.');

      const memberRoles = await memberRoleModel.findAll({
        where: { organizationMemberId: member.id },
      });
      expect(memberRoles).toHaveLength(2);
    });
  });

  describe('Failure Cases', () => {
    it('should throw NotFoundException when member does not exist', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const role = await createOrganizationRole({
        data: { organizationId: organization.id },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          memberId: randomUUID(),
          roleIds: [role.id],
          assignedByUserId: user.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.workflows.roleMemberNotFound',
      });
    });

    it('should throw NotFoundException when assignedBy user is not a member', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const nonMemberUser = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const role = await createOrganizationRole({
        data: { organizationId: organization.id },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          memberId: member.id,
          roleIds: [role.id],
          assignedByUserId: nonMemberUser.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.workflows.assignerNotFound',
      });
    });

    it('should throw BadRequestException when roleIds is empty', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          memberId: member.id,
          roleIds: [],
          assignedByUserId: user.id,
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.workflows.assignRoleRequired',
      });
    });

    it('should throw BadRequestException when role does not exist', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          memberId: member.id,
          roleIds: [randomUUID()],
          assignedByUserId: user.id,
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.workflows.assignRolesNotFound',
      });
    });

    it('should throw BadRequestException when trying to assign inactive role', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const inactiveRole = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Inactive Role',
          isActive: false,
        },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          memberId: member.id,
          roleIds: [inactiveRole.id],
          assignedByUserId: user.id,
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.workflows.assignRolesNotFound',
      });
    });
  });
});
