import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { CheckFolderAccessUseCase } from './check-folder-access.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createOrganizationDepartment } from '../../../../../../../tests/factories/organizationDepartment.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import {
  generateUniqueOrgName,
  generateUniqueDepartmentName,
} from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('CheckFolderAccessUseCase', () => {
  let module: TestingModule;
  let checkFolderAccessUseCase: CheckFolderAccessUseCase;
  let sequelize: Sequelize;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [CheckFolderAccessUseCase],
    }).compile();

    checkFolderAccessUseCase = module.get<CheckFolderAccessUseCase>(
      CheckFolderAccessUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should grant access when user has direct department access to folder', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      // Associate user with department
      await sequelize.models.OrganizationMemberDepartment.create({
        organizationMemberId: member.id,
        departmentId: department.id,
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      // Associate folder with department
      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: folder.id,
        departmentId: department.id,
      });

      const params = {
        folderId: folder.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkFolderAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe('Direct department access to folder');
    });

    it('should grant access when user has inherited access from parent folder', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      // Associate user with department
      await sequelize.models.OrganizationMemberDepartment.create({
        organizationMemberId: member.id,
        departmentId: department.id,
      });

      // Create parent folder with department
      const parentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Parent Folder',
          createdByUserId: user.id,
        },
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: parentFolder.id,
        departmentId: department.id,
      });

      // Create child folder without departments
      const childFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Child Folder',
          parentFolderId: parentFolder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: childFolder.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkFolderAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe('Access through parent folder department');
    });

    it('should grant access when folder has no departments (public access)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Public Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkFolderAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe(
        'Folder and parent folders have no departments (visible to all)',
      );
    });

    it('should grant access through multi-level parent hierarchy', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      await sequelize.models.OrganizationMemberDepartment.create({
        organizationMemberId: member.id,
        departmentId: department.id,
      });

      // Create grandparent folder with department
      const grandparentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Grandparent Folder',
          createdByUserId: user.id,
        },
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: grandparentFolder.id,
        departmentId: department.id,
      });

      // Create parent folder without departments
      const parentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Parent Folder',
          parentFolderId: grandparentFolder.id,
          createdByUserId: user.id,
        },
      });

      // Create child folder without departments
      const childFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Child Folder',
          parentFolderId: parentFolder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: childFolder.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkFolderAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe('Access through parent folder department');
    });
  });

  describe('Failure Cases', () => {
    it('should deny access when user not in any folder departments', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Restricted Folder',
          createdByUserId: user.id,
        },
      });

      // Associate folder with department but NOT user
      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: folder.id,
        departmentId: department.id,
      });

      const params = {
        folderId: folder.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkFolderAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(false);
      expect(result.reason).toBe('User not in folder departments');
    });

    it('should deny access when user not member of organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const ownerUser = await createUser({
        data: { email: generateUniqueEmail('owner') },
      });

      const nonMemberUser = await createUser({
        data: { email: generateUniqueEmail('nonmember') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: ownerUser.id,
        },
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: ownerUser.id,
        },
      });

      const params = {
        folderId: folder.id,
        userId: nonMemberUser.id,
        organizationId: organization.id,
      };

      const result = await checkFolderAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(false);
      expect(result.reason).toBe('User is not a member of this organization');
    });

    it('should deny access when folder not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const params = {
        folderId: randomUUID(),
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkFolderAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(false);
      expect(result.reason).toBe('Folder not found');
    });

    it('should deny access when parent has departments but user lacks access', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      // Create parent folder with department (user NOT in this department)
      const parentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Parent Folder',
          createdByUserId: user.id,
        },
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: parentFolder.id,
        departmentId: department.id,
      });

      // Create child folder without departments
      const childFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Child Folder',
          parentFolderId: parentFolder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: childFolder.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkFolderAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(false);
      expect(result.reason).toBe('User not in parent folder departments');
    });
  });

  describe('Edge Cases', () => {
    it('should handle deep folder hierarchy (5+ levels)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      await sequelize.models.OrganizationMemberDepartment.create({
        organizationMemberId: member.id,
        departmentId: department.id,
      });

      // Create 6-level hierarchy
      let currentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Level 1',
          createdByUserId: user.id,
        },
      });

      // Add department to root folder
      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: currentFolder.id,
        departmentId: department.id,
      });

      // Create 5 more levels
      for (let i = 2; i <= 6; i++) {
        currentFolder = await createDocumentFolder({
          data: {
            organizationId: organization.id,
            name: `Level ${i}`,
            parentFolderId: currentFolder.id,
            createdByUserId: user.id,
          },
        });
      }

      const params = {
        folderId: currentFolder.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkFolderAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe('Access through parent folder department');
    });

    it('should handle mixed department access in hierarchy', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const department1 = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department 1'),
        },
        organizationId: organization.id,
      });

      const department2 = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department 2'),
        },
        organizationId: organization.id,
      });

      // User only in department1
      await sequelize.models.OrganizationMemberDepartment.create({
        organizationMemberId: member.id,
        departmentId: department1.id,
      });

      // Root folder with department1 (user has access)
      const rootFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Root Folder',
          createdByUserId: user.id,
        },
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: rootFolder.id,
        departmentId: department1.id,
      });

      // Child folder with department2 (user does NOT have access)
      const childFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Child Folder',
          parentFolderId: rootFolder.id,
          createdByUserId: user.id,
        },
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: childFolder.id,
        departmentId: department2.id,
      });

      const params = {
        folderId: childFolder.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkFolderAccessUseCase.execute(params);

      // User should NOT have access because child folder has different department
      expect(result.hasAccess).toBe(false);
      expect(result.reason).toBe('User not in folder departments');
    });

    it('should handle root folder with no departments', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const rootFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Root Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: rootFolder.id,
        userId: user.id,
        organizationId: organization.id,
      };

      const result = await checkFolderAccessUseCase.execute(params);

      expect(result.hasAccess).toBe(true);
      expect(result.reason).toBe(
        'Folder and parent folders have no departments (visible to all)',
      );
    });

    it('should work with transaction', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          folderId: folder.id,
          userId: user.id,
          organizationId: organization.id,
        };

        const result = await checkFolderAccessUseCase.execute(
          params,
          transaction,
        );

        expect(result.hasAccess).toBe(true);

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });
});
