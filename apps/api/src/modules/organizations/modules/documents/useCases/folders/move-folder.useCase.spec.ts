import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { CheckFolderAccessUseCase } from './check-folder-access.useCase';
import { RecalculateFolderDepartmentsPublisher } from '../../events/recalculate-folder-departments.publisher';
import { MoveFolderUseCase } from './move-folder.useCase';
import { Sequelize } from 'sequelize-typescript';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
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

describe('MoveFolderUseCase', () => {
  let module: TestingModule;
  let moveFolderUseCase: MoveFolderUseCase;
  let sequelize: Sequelize;
  let folderModel: typeof DocumentFolder;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        MoveFolderUseCase,
        CheckFolderAccessUseCase,
        RecalculateFolderDepartmentsPublisher,
      ],
    }).compile();

    moveFolderUseCase = module.get<MoveFolderUseCase>(MoveFolderUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    folderModel = sequelize.models.DocumentFolder as typeof DocumentFolder;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should move folder to different parent', async () => {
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

      const sourceParent = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Source Parent',
          createdByUserId: user.id,
        },
      });

      const targetParent = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Target Parent',
          createdByUserId: user.id,
        },
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Folder to Move',
          parentFolderId: sourceParent.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        targetParentFolderId: targetParent.id,
      };

      const result = await moveFolderUseCase.execute(params);

      expect(result.parentFolderId).toBe(targetParent.id);

      const movedFolder = await folderModel.findByPk(folder.id);
      expect(movedFolder?.parentFolderId).toBe(targetParent.id);
    });

    it('should move folder to root (null parent)', async () => {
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Folder to Move',
          parentFolderId: parentFolder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        targetParentFolderId: null,
      };

      const result = await moveFolderUseCase.execute(params);

      expect(result.parentFolderId).toBeNull();

      const movedFolder = await folderModel.findByPk(folder.id);
      expect(movedFolder?.parentFolderId).toBeNull();
    });

    it('should move nested folder', async () => {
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

      const grandparent = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Grandparent',
          createdByUserId: user.id,
        },
      });

      const parent = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Parent',
          parentFolderId: grandparent.id,
          createdByUserId: user.id,
        },
      });

      const child = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Child',
          parentFolderId: parent.id,
          createdByUserId: user.id,
        },
      });

      const newParent = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'New Parent',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: child.id,
        organizationId: organization.id,
        userId: user.id,
        targetParentFolderId: newParent.id,
      };

      const result = await moveFolderUseCase.execute(params);

      expect(result.parentFolderId).toBe(newParent.id);

      const movedFolder = await folderModel.findByPk(child.id);
      expect(movedFolder?.parentFolderId).toBe(newParent.id);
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

      const targetParent = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Target Parent',
          createdByUserId: user.id,
        },
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Folder to Move',
          createdByUserId: user.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          folderId: folder.id,
          organizationId: organization.id,
          userId: user.id,
          targetParentFolderId: targetParent.id,
        };

        const result = await moveFolderUseCase.execute(params, transaction);

        expect(result.parentFolderId).toBe(targetParent.id);

        await transaction.commit();

        const movedFolder = await folderModel.findByPk(folder.id);
        expect(movedFolder?.parentFolderId).toBe(targetParent.id);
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
        targetParentFolderId: null,
      };

      await expect(moveFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.folderNotFound',
      });
    });

    it('should throw error when target parent not found', async () => {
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
          name: 'Folder to Move',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        targetParentFolderId: randomUUID(),
      };

      await expect(moveFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.targetFolderNotFound',
      });
    });

    it('should throw error when target parent in different organization', async () => {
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

      await createOrganizationMember({
        data: {
          organizationId: organization2.id,
          userId: user.id,
        },
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization1.id,
          name: 'Folder to Move',
          createdByUserId: user.id,
        },
      });

      const targetParent = await createDocumentFolder({
        data: {
          organizationId: organization2.id,
          name: 'Target Parent',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization1.id,
        userId: user.id,
        targetParentFolderId: targetParent.id,
      };

      await expect(moveFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.targetFolderNotFound',
      });
    });

    it('should throw error when moving to same location', async () => {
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
          name: 'Parent',
          createdByUserId: user.id,
        },
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Folder',
          parentFolderId: parentFolder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        targetParentFolderId: parentFolder.id,
      };

      await expect(moveFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.folders.alreadyHere',
      });
    });

    it('should throw error when moving folder into itself', async () => {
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
          name: 'Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        targetParentFolderId: folder.id,
      };

      await expect(moveFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.folders.moveIntoSelf',
      });
    });

    it('should throw error when moving folder into its descendant (cycle prevention)', async () => {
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

      const grandparent = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Grandparent',
          createdByUserId: user.id,
        },
      });

      const parent = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Parent',
          parentFolderId: grandparent.id,
          createdByUserId: user.id,
        },
      });

      const child = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Child',
          parentFolderId: parent.id,
          createdByUserId: user.id,
        },
      });

      // Try to move grandparent into child (its descendant)
      const params = {
        folderId: grandparent.id,
        organizationId: organization.id,
        userId: user.id,
        targetParentFolderId: child.id,
      };

      await expect(moveFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.folders.moveIntoDescendant',
      });
    });

    it('should throw error when user has no access to source folder', async () => {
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

      const parentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Parent',
          createdByUserId: user1.id,
        },
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Restricted Folder',
          parentFolderId: parentFolder.id,
          createdByUserId: user1.id,
        },
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: folder.id,
        departmentId: department.id,
      });

      const targetFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Target Folder',
          createdByUserId: user1.id,
        },
      });

      // User2 tries to move
      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user2.id,
        targetParentFolderId: targetFolder.id,
      };

      await expect(moveFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 403,
        code: 'errors.folders.noPermissionMove',
      });
    });

    it('should throw error when user has no access to target folder', async () => {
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

      const targetFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Restricted Target',
          createdByUserId: user1.id,
        },
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: targetFolder.id,
        departmentId: department.id,
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Public Folder',
          createdByUserId: user2.id,
        },
      });

      // User2 tries to move public folder into restricted folder
      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user2.id,
        targetParentFolderId: targetFolder.id,
      };

      await expect(moveFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 403,
        code: 'errors.documents.noPermissionTargetFolder',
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

      const parentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Parent',
          createdByUserId: ownerUser.id,
        },
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Folder',
          parentFolderId: parentFolder.id,
          createdByUserId: ownerUser.id,
        },
      });

      const targetFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Target',
          createdByUserId: ownerUser.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: nonMemberUser.id,
        targetParentFolderId: targetFolder.id,
      };

      await expect(moveFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 403,
        code: 'errors.folders.noPermissionMove',
      });
    });

    it('should throw error when moving to deleted folder', async () => {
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Folder to Move',
          createdByUserId: user.id,
        },
      });

      const targetFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Target Folder',
          createdByUserId: user.id,
          deletedAt: new Date(),
          deletedByMemberId: member.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        targetParentFolderId: targetFolder.id,
      };

      await expect(moveFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.targetFolderNotFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle folder already at root to root (same location)', async () => {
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
          name: 'Root Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
        userId: user.id,
        targetParentFolderId: null,
      };

      // Should throw error for same location
      await expect(moveFolderUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.folders.alreadyHere',
      });
    });

    it('should move deeply nested folder to root', async () => {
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

      // Create 5-level hierarchy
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

      const params = {
        folderId: currentFolder.id,
        organizationId: organization.id,
        userId: user.id,
        targetParentFolderId: null,
      };

      const result = await moveFolderUseCase.execute(params);

      expect(result.parentFolderId).toBeNull();

      const movedFolder = await folderModel.findByPk(currentFolder.id);
      expect(movedFolder?.parentFolderId).toBeNull();
    });

    it('should move folder with large subfolder tree', async () => {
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

      const folderToMove = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Folder with Subfolders',
          createdByUserId: user.id,
        },
      });

      // Create 10 subfolders
      for (let i = 1; i <= 10; i++) {
        await createDocumentFolder({
          data: {
            organizationId: organization.id,
            name: `Subfolder ${i}`,
            parentFolderId: folderToMove.id,
            createdByUserId: user.id,
          },
        });
      }

      const targetParent = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Target Parent',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folderToMove.id,
        organizationId: organization.id,
        userId: user.id,
        targetParentFolderId: targetParent.id,
      };

      const result = await moveFolderUseCase.execute(params);

      expect(result.parentFolderId).toBe(targetParent.id);

      // Verify subfolders are still children of moved folder
      const subfolders = await folderModel.findAll({
        where: {
          organizationId: organization.id,
          parentFolderId: folderToMove.id,
        },
      });

      expect(subfolders).toHaveLength(10);
    });
  });
});
