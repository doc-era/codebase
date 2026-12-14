import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { ListDepartmentExclusiveItemsUseCase } from './list-department-exclusive-items.useCase';
import { DeleteDepartmentUseCase } from './delete-department.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import OrganizationMemberDepartment from '../../../../../database/models/organization-member-department.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createOrganizationDepartment } from '../../../../../../tests/factories/organizationDepartment.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { appendMemberToDepartment } from '../../../../../../tests/factories/organizationMemberDepartment.factory';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { generateUniqueDepartmentName } from '../../../../../../tests/helpers/organization';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentFolder } from '../../../../../../tests/factories/documentFolder.factory';
import { createDocumentDepartment } from '../../../../../../tests/factories/documentDepartment.factory';
import { createDocumentFolderDepartment } from '../../../../../../tests/factories/documentFolderDepartment.factory';
import { randomUUID } from 'node:crypto';

describe('DeleteDepartmentUseCase', () => {
  let module: TestingModule;
  let deleteDepartmentUseCase: DeleteDepartmentUseCase;
  let sequelize: Sequelize;
  let departmentModel: typeof OrganizationDepartment;
  let memberDepartmentModel: typeof OrganizationMemberDepartment;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [DeleteDepartmentUseCase, ListDepartmentExclusiveItemsUseCase],
    }).compile();

    deleteDepartmentUseCase = module.get<DeleteDepartmentUseCase>(
      DeleteDepartmentUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    departmentModel = sequelize.models
      .OrganizationDepartment as typeof OrganizationDepartment;
    memberDepartmentModel = sequelize.models
      .OrganizationMemberDepartment as typeof OrganizationMemberDepartment;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should delete department without members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Department to delete',
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await deleteDepartmentUseCase.execute(params);

      expect(result).toMatchObject({
        success: true,
      });

      // Verify department was deleted
      const deletedDepartment = await departmentModel.findByPk(department.id);
      expect(deletedDepartment).toBeNull();
    });

    it('should delete department with members (cascade removal)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Department with members',
        },
      });

      // Create members and assign them to department
      const users = await Promise.all([
        createUser({ data: { email: generateUniqueEmail('user1') } }),
        createUser({ data: { email: generateUniqueEmail('user2') } }),
        createUser({ data: { email: generateUniqueEmail('user3') } }),
      ]);

      const members = await Promise.all(
        users.map((user) =>
          createOrganizationMember({
            data: {
              organizationId: organization.id,
              userId: user.id,
              isActive: true,
              joinedAt: new Date(),
            },
          }),
        ),
      );

      // Assign members to department
      await Promise.all(
        members.map((member) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: department.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await deleteDepartmentUseCase.execute(params);

      expect(result).toMatchObject({
        success: true,
      });

      // Verify department was deleted
      const deletedDepartment = await departmentModel.findByPk(department.id);
      expect(deletedDepartment).toBeNull();

      // Verify member associations were removed
      const memberAssociations = await memberDepartmentModel.findAll({
        where: { departmentId: department.id },
      });
      expect(memberAssociations).toHaveLength(0);

      // Verify members still exist
      const remainingMembers =
        await sequelize.models.OrganizationMember.findAll({
          where: { organizationId: organization.id },
        });
      expect(remainingMembers).toHaveLength(3);
    });

    it('should delete multiple departments', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const departments = await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('HR'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Finance'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('IT'),
          },
        }),
      ]);

      const results = await Promise.all(
        departments.map((department) =>
          deleteDepartmentUseCase.execute({
            organizationId: organization.id,
            departmentId: department.id,
          }),
        ),
      );

      expect(results).toHaveLength(3);
      expect(results.every((r) => r.success)).toBe(true);

      // Verify all departments were deleted
      const remainingDepartments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(remainingDepartments).toHaveLength(0);
    });

    it('should delete department with special characters in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: 'Departamento & Financeiro (Ltda.) - Especial: @#$%^&*()',
          description: 'Department with special characters',
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await deleteDepartmentUseCase.execute(params);

      expect(result.success).toBe(true);

      // Verify department was deleted
      const deletedDepartment = await departmentModel.findByPk(department.id);
      expect(deletedDepartment).toBeNull();
    });

    it('should delete department with unicode characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: 'Departamento com Caracteres Especiais: ção, ñ, émojis 🚀',
          description: 'Department with unicode characters',
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await deleteDepartmentUseCase.execute(params);

      expect(result.success).toBe(true);

      // Verify department was deleted
      const deletedDepartment = await departmentModel.findByPk(department.id);
      expect(deletedDepartment).toBeNull();
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when department not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        departmentId: randomUUID(),
      };

      await expect(
        deleteDepartmentUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.organizations.departments.notFound',
      });
    });

    it('should throw error when department not in organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization: organization1,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      const params = {
        organizationId: organization2.id,
        departmentId: department.id,
      };

      await expect(
        deleteDepartmentUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.organizations.departments.notFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle transaction rollback verification', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      const beforeCount = await departmentModel.count({
        where: { organizationId: organization.id },
      });

      // Try to delete non-existent department
      await expect(
        deleteDepartmentUseCase.execute({
          organizationId: organization.id,
          departmentId: randomUUID(),
        }),
      ).rejects.toThrow();

      // Verify no departments were deleted
      const afterCount = await departmentModel.count({
        where: { organizationId: organization.id },
      });
      expect(afterCount).toBe(beforeCount);

      // Verify original department still exists
      const originalDepartment = await departmentModel.findByPk(department.id);
      expect(originalDepartment).toBeDefined();
    });

    it('should verify member associations are removed', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      // Create member and assign to department
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      await appendMemberToDepartment({
        memberId: member.id,
        departmentId: department.id,
      });

      // Verify association exists
      const beforeAssociations = await memberDepartmentModel.findAll({
        where: { departmentId: department.id },
      });
      expect(beforeAssociations).toHaveLength(1);

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await deleteDepartmentUseCase.execute(params);

      expect(result.success).toBe(true);

      // Verify department was deleted
      const deletedDepartment = await departmentModel.findByPk(department.id);
      expect(deletedDepartment).toBeNull();

      // Verify member associations were removed
      const afterAssociations = await memberDepartmentModel.findAll({
        where: { departmentId: department.id },
      });
      expect(afterAssociations).toHaveLength(0);

      // Verify member still exists
      const remainingMember =
        await sequelize.models.OrganizationMember.findByPk(member.id);
      expect(remainingMember).toBeDefined();
    });

    it('should handle department with many members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('Large Department'),
        },
      });

      // Create many members
      const users = await Promise.all(
        Array.from({ length: 50 }, (_, i) =>
          createUser({
            data: { email: generateUniqueEmail(`user${i}`) },
          }),
        ),
      );

      const members = await Promise.all(
        users.map((user) =>
          createOrganizationMember({
            data: {
              organizationId: organization.id,
              userId: user.id,
              isActive: true,
              joinedAt: new Date(),
            },
          }),
        ),
      );

      // Assign all members to department
      await Promise.all(
        members.map((member) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: department.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await deleteDepartmentUseCase.execute(params);

      expect(result.success).toBe(true);

      // Verify department was deleted
      const deletedDepartment = await departmentModel.findByPk(department.id);
      expect(deletedDepartment).toBeNull();

      // Verify all member associations were removed
      const memberAssociations = await memberDepartmentModel.findAll({
        where: { departmentId: department.id },
      });
      expect(memberAssociations).toHaveLength(0);

      // Verify all members still exist
      const remainingMembers =
        await sequelize.models.OrganizationMember.findAll({
          where: { organizationId: organization.id },
        });
      expect(remainingMembers).toHaveLength(50);
    });

    it('should handle department with mixed active and inactive members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      // Create active and inactive members
      const activeUser = await createUser({
        data: { email: generateUniqueEmail('active') },
      });
      const inactiveUser = await createUser({
        data: { email: generateUniqueEmail('inactive') },
      });

      const activeMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: activeUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const inactiveMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: inactiveUser.id,
          isActive: false,
          joinedAt: new Date(),
        },
      });

      // Assign both members to department
      await appendMemberToDepartment({
        memberId: activeMember.id,
        departmentId: department.id,
      });
      await appendMemberToDepartment({
        memberId: inactiveMember.id,
        departmentId: department.id,
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await deleteDepartmentUseCase.execute(params);

      expect(result.success).toBe(true);

      // Verify department was deleted
      const deletedDepartment = await departmentModel.findByPk(department.id);
      expect(deletedDepartment).toBeNull();

      // Verify all member associations were removed
      const memberAssociations = await memberDepartmentModel.findAll({
        where: { departmentId: department.id },
      });
      expect(memberAssociations).toHaveLength(0);
    });

    it('should handle rapid sequential department deletion', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const departments = await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          createOrganizationDepartment({
            organization,
            data: {
              name: generateUniqueDepartmentName(`Dept${i}`),
            },
          }),
        ),
      );

      const results = await Promise.all(
        departments.map((department) =>
          deleteDepartmentUseCase.execute({
            organizationId: organization.id,
            departmentId: department.id,
          }),
        ),
      );

      expect(results).toHaveLength(10);
      expect(results.every((r) => r.success)).toBe(true);

      // Verify all departments were deleted
      const remainingDepartments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(remainingDepartments).toHaveLength(0);
    });

    it('should handle department with long name and description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const longName = 'A'.repeat(100);
      const longDescription = 'B'.repeat(1000);

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: longName,
          description: longDescription,
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await deleteDepartmentUseCase.execute(params);

      expect(result.success).toBe(true);

      // Verify department was deleted
      const deletedDepartment = await departmentModel.findByPk(department.id);
      expect(deletedDepartment).toBeNull();
    });

    it('should handle department with empty description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: null,
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await deleteDepartmentUseCase.execute(params);

      expect(result.success).toBe(true);

      // Verify department was deleted
      const deletedDepartment = await departmentModel.findByPk(department.id);
      expect(deletedDepartment).toBeNull();
    });
  });

  describe('Items restricted only to this department', () => {
    const setup = async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({ data: { email: generateUniqueEmail() } });
      const department = await createOrganizationDepartment({
        organization,
        data: { name: generateUniqueDepartmentName() },
      });
      const other = await createOrganizationDepartment({
        organization,
        data: { name: generateUniqueDepartmentName() },
      });
      return { organization, user, department, other };
    };

    it('refuses to delete while a document is restricted to it alone', async () => {
      const { organization, user, department } = await setup();
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: user.id,
          name: 'Folha de pagamento',
        },
      });
      await createDocumentDepartment({
        data: { documentId: document.id, departmentId: department.id },
      });

      const attempt = deleteDepartmentUseCase.execute({
        organizationId: organization.id,
        departmentId: department.id,
      });
      await expect(attempt).rejects.toMatchObject({
        status: 409,
        code: 'errors.organizations.departments.hasExclusiveItems',
      });
      expect(await departmentModel.findByPk(department.id)).not.toBeNull();
    });

    it('also counts folders and items in the trash', async () => {
      const { organization, user, department } = await setup();
      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          createdByUserId: user.id,
          name: 'RH',
        },
      });
      await createDocumentFolderDepartment({
        data: { documentFolderId: folder.id, departmentId: department.id },
      });
      const trashed = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: user.id,
          deletedAt: new Date(),
        },
      });
      await createDocumentDepartment({
        data: { documentId: trashed.id, departmentId: department.id },
      });

      await expect(
        deleteDepartmentUseCase.execute({
          organizationId: organization.id,
          departmentId: department.id,
        }),
      ).rejects.toMatchObject({
        status: 409,
        code: 'errors.organizations.departments.hasExclusiveItems',
      });
      const exclusive = await module
        .get(ListDepartmentExclusiveItemsUseCase)
        .execute({
          organizationId: organization.id,
          departmentId: department.id,
        });
      expect(exclusive.total).toBe(2);
    });

    it('deletes when every restricted item is also restricted to another department', async () => {
      const { organization, user, department, other } = await setup();
      const document = await createDocument({
        data: { organizationId: organization.id, createdByUserId: user.id },
      });
      await createDocumentDepartment({
        data: { documentId: document.id, departmentId: department.id },
      });
      await createDocumentDepartment({
        data: { documentId: document.id, departmentId: other.id },
      });

      await expect(
        deleteDepartmentUseCase.execute({
          organizationId: organization.id,
          departmentId: department.id,
        }),
      ).resolves.toMatchObject({ success: true });
      expect(await departmentModel.findByPk(department.id)).toBeNull();
    });
  });
});
