import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { RecalculateFolderDepartmentsPublisher } from '../../events/recalculate-folder-departments.publisher';
import { CreateFolderUseCase } from './create-folder.useCase';
import { Sequelize } from 'sequelize-typescript';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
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

describe('CreateFolderUseCase', () => {
  let module: TestingModule;
  let createFolderUseCase: CreateFolderUseCase;
  let sequelize: Sequelize;
  let folderModel: typeof DocumentFolder;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [CreateFolderUseCase, RecalculateFolderDepartmentsPublisher],
    }).compile();

    createFolderUseCase = module.get<CreateFolderUseCase>(CreateFolderUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    folderModel = sequelize.models.DocumentFolder as typeof DocumentFolder;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create folder with minimal data (name only)', async () => {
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
        organizationId: organization.id,
        name: 'Test Folder',
        creator: { userId: user.id },
      };

      const result = await createFolderUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        organizationId: organization.id,
        parentFolderId: null,
        name: 'Test Folder',
        description: null,
        createdByUserId: user.id,
        departments: [],
      });

      // Verify folder was created in database
      const folder = await folderModel.findByPk(result.id);
      expect(folder).toBeDefined();
      expect(folder?.name).toBe('Test Folder');
      expect(folder?.description).toBeNull();
      expect(folder?.parentFolderId).toBeNull();
    });

    it('should create folder with description', async () => {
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
        organizationId: organization.id,
        name: 'Test Folder',
        description: 'This is a test folder description',
        creator: { userId: user.id },
      };

      const result = await createFolderUseCase.execute(params);

      expect(result.description).toBe('This is a test folder description');

      const folder = await folderModel.findByPk(result.id);
      expect(folder?.description).toBe('This is a test folder description');
    });

    it('should create folder with parent folder', async () => {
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

      const parentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Parent Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        name: 'Child Folder',
        parentFolderId: parentFolder.id,
        creator: { userId: user.id },
      };

      const result = await createFolderUseCase.execute(params);

      expect(result.parentFolderId).toBe(parentFolder.id);

      const folder = await folderModel.findByPk(result.id);
      expect(folder?.parentFolderId).toBe(parentFolder.id);
    });

    it('should create folder with departments', async () => {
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

      const params = {
        organizationId: organization.id,
        name: 'Test Folder',
        departmentIds: [department1.id, department2.id],
        creator: { userId: user.id },
      };

      const result = await createFolderUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(result.departments.map((d) => d.id)).toContain(department1.id);
      expect(result.departments.map((d) => d.id)).toContain(department2.id);

      // Verify departments were associated
      const folder = await folderModel.findByPk(result.id, {
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
          },
        ],
      });
      expect(folder?.departments).toHaveLength(2);
    });

    it('should create folder with all fields', async () => {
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

      const parentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Parent Folder',
          createdByUserId: user.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      const params = {
        organizationId: organization.id,
        name: 'Complete Folder',
        description: 'A folder with all fields',
        parentFolderId: parentFolder.id,
        departmentIds: [department.id],
        creator: { userId: user.id },
      };

      const result = await createFolderUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        organizationId: organization.id,
        parentFolderId: parentFolder.id,
        name: 'Complete Folder',
        description: 'A folder with all fields',
        createdByUserId: user.id,
        departments: [{ id: department.id, name: department.name }],
      });

      // Verify all associations were created
      const folder = await folderModel.findByPk(result.id, {
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
          },
        ],
      });

      expect(folder?.departments).toHaveLength(1);
      expect(folder?.departments[0].id).toBe(department.id);
    });

    it('should create nested folder (child of child)', async () => {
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

      const grandparentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Grandparent Folder',
          createdByUserId: user.id,
        },
      });

      const parentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Parent Folder',
          parentFolderId: grandparentFolder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        name: 'Child Folder',
        parentFolderId: parentFolder.id,
        creator: { userId: user.id },
      };

      const result = await createFolderUseCase.execute(params);

      expect(result.parentFolderId).toBe(parentFolder.id);

      // Verify the folder hierarchy
      const folder = await folderModel.findByPk(result.id);
      expect(folder?.parentFolderId).toBe(parentFolder.id);

      const parent = await folderModel.findByPk(parentFolder.id);
      expect(parent?.parentFolderId).toBe(grandparentFolder.id);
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

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          name: 'Test Folder',
          creator: { userId: user.id },
        };

        const result = await createFolderUseCase.execute(params, transaction);

        expect(result).toBeDefined();
        expect(result.name).toBe('Test Folder');

        await transaction.commit();

        // Verify folder exists after commit
        const folder = await folderModel.findByPk(result.id);
        expect(folder).toBeDefined();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when parent folder not found', async () => {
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
        organizationId: organization.id,
        name: 'Test Folder',
        parentFolderId: randomUUID(),
        creator: { userId: user.id },
      };

      await expect(createFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.folders.parentNotFound',
      });
    });

    it('should throw error when parent folder in different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user.id,
        },
      });

      const parentFolder = await createDocumentFolder({
        data: {
          organizationId: organization2.id,
          name: 'Parent Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization1.id,
        name: 'Test Folder',
        parentFolderId: parentFolder.id,
        creator: { userId: user.id },
      };

      await expect(createFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.folders.parentNotFound',
      });
    });

    it('should throw error when invalid department IDs', async () => {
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
        organizationId: organization.id,
        name: 'Test Folder',
        departmentIds: [randomUUID(), randomUUID()],
        creator: { userId: user.id },
      };

      await expect(createFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.documents.invalidDepartments',
      });
    });

    it('should throw error when some departments not found', async () => {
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

      const params = {
        organizationId: organization.id,
        name: 'Test Folder',
        departmentIds: [department.id, randomUUID()],
        creator: { userId: user.id },
      };

      await expect(createFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.documents.invalidDepartments',
      });
    });

    it('should throw error with duplicate department IDs', async () => {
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

      const params = {
        organizationId: organization.id,
        name: 'Test Folder',
        departmentIds: [department.id, department.id],
        creator: { userId: user.id },
      };

      // Should throw error because of duplicate department IDs
      await expect(createFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.documents.invalidDepartments',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should create with empty departments array', async () => {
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
        organizationId: organization.id,
        name: 'Test Folder',
        departmentIds: [],
        creator: { userId: user.id },
      };

      const result = await createFolderUseCase.execute(params);

      expect(result.departments).toHaveLength(0);
    });

    it('should create deeply nested folder (5 levels deep)', async () => {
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

      // Create 5 levels of folders
      let currentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Level 1',
          createdByUserId: user.id,
        },
      });

      for (let i = 2; i <= 5; i++) {
        currentFolder = await createDocumentFolder({
          data: {
            organizationId: organization.id,
            name: `Level ${i}`,
            parentFolderId: currentFolder.id,
            createdByUserId: user.id,
          },
        });
      }

      // Create level 6
      const params = {
        organizationId: organization.id,
        name: 'Level 6',
        parentFolderId: currentFolder.id,
        creator: { userId: user.id },
      };

      const result = await createFolderUseCase.execute(params);

      expect(result.parentFolderId).toBe(currentFolder.id);
      expect(result.name).toBe('Level 6');

      // Verify the deep hierarchy exists
      const folder = await folderModel.findByPk(result.id);
      expect(folder).toBeDefined();
    });

    it('should handle very long folder name', async () => {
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

      const longName = 'A'.repeat(200);

      const params = {
        organizationId: organization.id,
        name: longName,
        creator: { userId: user.id },
      };

      const result = await createFolderUseCase.execute(params);

      expect(result.name).toBe(longName);

      const folder = await folderModel.findByPk(result.id);
      expect(folder?.name).toBe(longName);
    });
  });
});
