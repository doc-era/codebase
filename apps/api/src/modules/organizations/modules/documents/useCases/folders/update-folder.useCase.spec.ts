import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { CheckFolderAccessUseCase } from './check-folder-access.useCase';
import { RecalculateFolderDepartmentsPublisher } from '../../events/recalculate-folder-departments.publisher';
import { UpdateFolderUseCase } from './update-folder.useCase';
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

describe('UpdateFolderUseCase', () => {
  let module: TestingModule;
  let updateFolderUseCase: UpdateFolderUseCase;
  let sequelize: Sequelize;
  let folderModel: typeof DocumentFolder;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        UpdateFolderUseCase,
        CheckFolderAccessUseCase,
        RecalculateFolderDepartmentsPublisher,
      ],
    }).compile();

    updateFolderUseCase = module.get<UpdateFolderUseCase>(UpdateFolderUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    folderModel = sequelize.models.DocumentFolder as typeof DocumentFolder;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update name only', async () => {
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
          name: 'Original Name',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        name: 'Updated Name',
      };

      const result = await updateFolderUseCase.execute(params);

      expect(result.name).toBe('Updated Name');

      const updatedFolder = await folderModel.findByPk(folder.id);
      expect(updatedFolder?.name).toBe('Updated Name');
    });

    it('should update description only', async () => {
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
          description: 'Original description',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        description: 'Updated description',
      };

      const result = await updateFolderUseCase.execute(params);

      expect(result.description).toBe('Updated description');

      const updatedFolder = await folderModel.findByPk(folder.id);
      expect(updatedFolder?.description).toBe('Updated description');
    });

    it('should update departments only', async () => {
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        departmentIds: [department1.id, department2.id],
      };

      const result = await updateFolderUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(result.departments.map((d) => d.id)).toContain(department1.id);
      expect(result.departments.map((d) => d.id)).toContain(department2.id);

      const updatedFolder = await folderModel.findByPk(folder.id, {
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
          },
        ],
      });
      expect(updatedFolder?.departments).toHaveLength(2);
    });

    it('should update all fields', async () => {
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
          name: 'Original Name',
          description: 'Original description',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        name: 'Updated Name',
        description: 'Updated description',
        departmentIds: [department.id],
      };

      const result = await updateFolderUseCase.execute(params);

      expect(result.name).toBe('Updated Name');
      expect(result.description).toBe('Updated description');
      expect(result.departments).toHaveLength(1);
      expect(result.departments[0].id).toBe(department.id);

      const updatedFolder = await folderModel.findByPk(folder.id, {
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
          },
        ],
      });
      expect(updatedFolder?.name).toBe('Updated Name');
      expect(updatedFolder?.description).toBe('Updated description');
      expect(updatedFolder?.departments).toHaveLength(1);
    });

    it('should clear description (set to empty string)', async () => {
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
          description: 'Original description',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        description: '',
      };

      const result = await updateFolderUseCase.execute(params);

      expect(result.description).toBe('');

      const updatedFolder = await folderModel.findByPk(folder.id);
      expect(updatedFolder?.description).toBe('');
    });

    it('should clear departments (empty array)', async () => {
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

      // Add user to department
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
        organizationId: organization.id,
        userId: user.id,
        departmentIds: [],
      };

      const result = await updateFolderUseCase.execute(params);

      expect(result.departments).toHaveLength(0);

      const updatedFolder = await folderModel.findByPk(folder.id, {
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
          },
        ],
      });
      expect(updatedFolder?.departments).toHaveLength(0);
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
          name: 'Original Name',
          createdByUserId: user.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          folderId: folder.id,
          organizationId: organization.id,
          userId: user.id,
          name: 'Updated Name',
        };

        const result = await updateFolderUseCase.execute(params, transaction);

        expect(result.name).toBe('Updated Name');

        await transaction.commit();

        const updatedFolder = await folderModel.findByPk(folder.id);
        expect(updatedFolder?.name).toBe('Updated Name');
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when folder not found', async () => {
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
        organizationId: organization.id,
        userId: user.id,
        name: 'Updated Name',
      };

      await expect(updateFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.folderNotFound',
      });
    });

    it('should throw error when folder in different organization', async () => {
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization2.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization1.id,
        userId: user.id,
        name: 'Updated Name',
      };

      await expect(updateFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.folderNotFound',
      });
    });

    it('should throw error when user has no access', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user1.id,
        },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user2.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      // Only user1 in department
      await sequelize.models.OrganizationMemberDepartment.create({
        organizationMemberId: member1.id,
        departmentId: department.id,
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Restricted Folder',
          createdByUserId: user1.id,
        },
      });

      // Associate folder with department
      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: folder.id,
        departmentId: department.id,
      });

      // User2 tries to update
      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user2.id,
        name: 'Updated Name',
      };

      await expect(updateFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 403,
        code: 'errors.folders.noPermissionEdit',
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        departmentIds: [randomUUID(), randomUUID()],
      };

      await expect(updateFolderUseCase.execute(params)).rejects.toMatchObject({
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        departmentIds: [department.id, randomUUID()],
      };

      await expect(updateFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.documents.invalidDepartments',
      });
    });

    it('should throw error when user not member of organization', async () => {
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
        organizationId: organization.id,
        userId: nonMemberUser.id,
        name: 'Updated Name',
      };

      await expect(updateFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 403,
        code: 'errors.folders.noPermissionEdit',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle update with duplicate department IDs', async () => {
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
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        departmentIds: [department.id, department.id],
      };

      // Should throw error for duplicate department IDs
      await expect(updateFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.documents.invalidDepartments',
      });
    });

    it('should allow update with same values (no-op)', async () => {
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
          description: 'Test description',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        name: 'Test Folder',
        description: 'Test description',
      };

      const result = await updateFolderUseCase.execute(params);

      expect(result.name).toBe('Test Folder');
      expect(result.description).toBe('Test description');
    });

    it('should replace existing departments with new ones', async () => {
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

      // User in both departments
      await sequelize.models.OrganizationMemberDepartment.create({
        organizationMemberId: member.id,
        departmentId: department1.id,
      });

      await sequelize.models.OrganizationMemberDepartment.create({
        organizationMemberId: member.id,
        departmentId: department2.id,
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      // Initially associate with department1
      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: folder.id,
        departmentId: department1.id,
      });

      // Replace with department2
      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        departmentIds: [department2.id],
      };

      const result = await updateFolderUseCase.execute(params);

      expect(result.departments).toHaveLength(1);
      expect(result.departments[0].id).toBe(department2.id);

      const updatedFolder = await folderModel.findByPk(folder.id, {
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
          },
        ],
      });
      expect(updatedFolder?.departments).toHaveLength(1);
      expect(updatedFolder?.departments[0].id).toBe(department2.id);
    });
  });
});
