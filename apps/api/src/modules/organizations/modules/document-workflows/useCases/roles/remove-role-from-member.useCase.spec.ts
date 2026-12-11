import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { RemoveRoleFromMemberUseCase } from './remove-role-from-member.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import OrganizationMemberRole from '../../../../../../database/models/organization-member-role.model';
import { randomUUID } from 'node:crypto';

describe('RemoveRoleFromMemberUseCase', () => {
  let module: TestingModule;
  let useCase: RemoveRoleFromMemberUseCase;
  let sequelize: Sequelize;
  let memberRoleModel: typeof OrganizationMemberRole;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [RemoveRoleFromMemberUseCase],
    }).compile();

    useCase = module.get<RemoveRoleFromMemberUseCase>(
      RemoveRoleFromMemberUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    memberRoleModel = sequelize.models
      .OrganizationMemberRole as typeof OrganizationMemberRole;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should remove role from member', async () => {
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

      // Assign role first
      await memberRoleModel.create({
        organizationMemberId: member.id,
        organizationRoleId: role.id,
        assignedByMemberId: assignedByMember.id,
        assignedAt: new Date(),
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        roleId: role.id,
        locale: 'en',
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe('Role removed from the member.');

      const memberRoles = await memberRoleModel.findAll({
        where: {
          organizationMemberId: member.id,
          organizationRoleId: role.id,
        },
      });
      expect(memberRoles).toHaveLength(0);
    });

    it('should not affect other roles when removing one', async () => {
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

      // Assign both roles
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

      // Remove role1
      await useCase.execute({
        organizationId: organization.id,
        memberId: member.id,
        roleId: role1.id,
      });

      const memberRoles = await memberRoleModel.findAll({
        where: { organizationMemberId: member.id },
      });
      expect(memberRoles).toHaveLength(1);
      expect(memberRoles[0].organizationRoleId).toBe(role2.id);
    });
  });

  describe('Failure Cases', () => {
    it('should throw NotFoundException when member does not exist', async () => {
      const organization = await createOrganization();
      const role = await createOrganizationRole({
        data: { organizationId: organization.id },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          memberId: randomUUID(),
          roleId: role.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.workflows.roleMemberNotFound',
      });
    });

    it('should throw NotFoundException when role does not exist', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          memberId: member.id,
          roleId: randomUUID(),
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.workflows.roleAssignmentNotFound',
      });
    });

    it('should throw NotFoundException when member does not have the role', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Test Role' },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          memberId: member.id,
          roleId: role.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.workflows.roleAssignmentNotFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should work with transaction', async () => {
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
        data: { organizationId: organization.id },
      });

      await memberRoleModel.create({
        organizationMemberId: member.id,
        organizationRoleId: role.id,
        assignedByMemberId: assignedByMember.id,
        assignedAt: new Date(),
      });

      const transaction = await sequelize.transaction();

      try {
        const result = await useCase.execute(
          {
            organizationId: organization.id,
            memberId: member.id,
            roleId: role.id,
          },
          transaction,
        );

        expect(result.success).toBe(true);
        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });
});
