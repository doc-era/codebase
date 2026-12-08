import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetFolderTreeUseCase } from './get-folder-tree.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createOrganizationDepartment } from '../../../../../../../tests/factories/organizationDepartment.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import {
  generateUniqueOrgName,
  generateUniqueDepartmentName,
} from '../../../../../../../tests/helpers/organization';

describe('GetFolderTreeUseCase', () => {
  let module: TestingModule;
  let getFolderTreeUseCase: GetFolderTreeUseCase;
  let sequelize: Sequelize;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GetFolderTreeUseCase],
    }).compile();

    getFolderTreeUseCase =
      module.get<GetFolderTreeUseCase>(GetFolderTreeUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get tree for organization with flat structure', async () => {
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

      await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Folder A',
          createdByUserId: user.id,
        },
      });

      await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Folder B',
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document 1',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getFolderTreeUseCase.execute(params);

      expect(result.length).toBeGreaterThanOrEqual(3);

      const folders = result.filter((item) => item.type === 'folder');
      const documents = result.filter((item) => item.type === 'document');

      expect(folders.length).toBeGreaterThanOrEqual(2);
      expect(documents.length).toBeGreaterThanOrEqual(1);

      // Verify folders come before documents
      const firstFolder = result.find((item) => item.type === 'folder');
      const firstDocument = result.find((item) => item.type === 'document');

      if (firstFolder && firstDocument) {
        const folderIndex = result.indexOf(firstFolder);
        const docIndex = result.indexOf(firstDocument);
        expect(folderIndex).toBeLessThan(docIndex);
      }
    });

    it('should get tree with nested folders', async () => {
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

      await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Child Folder',
          parentFolderId: parentFolder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getFolderTreeUseCase.execute(params);

      const parent = result.find((item) => item.name === 'Parent Folder');
      expect(parent).toBeDefined();
      expect(parent?.type).toBe('folder');
      expect(parent?.children).toBeDefined();
      expect(parent?.children?.length).toBeGreaterThanOrEqual(1);

      const child = parent?.children?.find(
        (item) => item.name === 'Child Folder',
      );
      expect(child).toBeDefined();
      expect(child?.type).toBe('folder');
    });

    it('should get tree with documents at various levels', async () => {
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
          name: 'Parent With Docs',
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Root Document',
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document in Parent',
          folderId: parentFolder.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getFolderTreeUseCase.execute(params);

      // Verify root document exists
      const rootDoc = result.find((item) => item.name === 'Root Document');
      expect(rootDoc).toBeDefined();
      expect(rootDoc?.type).toBe('document');

      // Verify parent folder with child document
      const parent = result.find((item) => item.name === 'Parent With Docs');
      expect(parent).toBeDefined();
      expect(parent?.children).toBeDefined();

      const childDoc = parent?.children?.find(
        (item) => item.name === 'Document in Parent',
      );
      expect(childDoc).toBeDefined();
      expect(childDoc?.type).toBe('document');
    });

    it('should verify department-based filtering', async () => {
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

      const restrictedFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Restricted Folder',
          createdByUserId: user1.id,
        },
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: restrictedFolder.id,
        departmentId: department.id,
      });

      await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Public Folder',
          createdByUserId: user1.id,
        },
      });

      // User1 should see both
      const result1 = await getFolderTreeUseCase.execute({
        organizationId: organization.id,
        userId: user1.id,
      });

      const names1 = result1.map((item) => item.name);
      expect(names1).toContain('Restricted Folder');
      expect(names1).toContain('Public Folder');

      // User2 should only see public
      const result2 = await getFolderTreeUseCase.execute({
        organizationId: organization.id,
        userId: user2.id,
      });

      const names2 = result2.map((item) => item.name);
      expect(names2).not.toContain('Restricted Folder');
      expect(names2).toContain('Public Folder');
    });

    it('should verify public folders visible to all', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      await createOrganizationMember({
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

      await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Public Shared Folder',
          createdByUserId: user1.id,
        },
      });

      const result1 = await getFolderTreeUseCase.execute({
        organizationId: organization.id,
        userId: user1.id,
      });

      const result2 = await getFolderTreeUseCase.execute({
        organizationId: organization.id,
        userId: user2.id,
      });

      const names1 = result1.map((item) => item.name);
      const names2 = result2.map((item) => item.name);

      expect(names1).toContain('Public Shared Folder');
      expect(names2).toContain('Public Shared Folder');
    });

    it('should include latest version in document nodes', async () => {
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document with Version',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getFolderTreeUseCase.execute(params);

      const doc = result.find((item) => item.name === 'Document with Version');
      expect(doc).toBeDefined();
      expect(doc?.latestVersion).toBeDefined();
      expect(doc?.latestVersion?.versionNumber).toBe(1);
      expect(doc?.latestVersion?.storageFile?.originalName).toBe('test.pdf');
    });
  });

  describe('Edge Cases', () => {
    it('should return empty array for empty organization', async () => {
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
        userId: user.id,
      };

      const result = await getFolderTreeUseCase.execute(params);

      expect(result).toEqual([]);
    });

    it('should handle deep hierarchy (5+ levels)', async () => {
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

      // Create 6-level hierarchy
      let currentFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Level 1',
          createdByUserId: user.id,
        },
      });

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
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getFolderTreeUseCase.execute(params);

      // Navigate through the tree
      let currentNode = result.find((item) => item.name === 'Level 1');
      expect(currentNode).toBeDefined();

      for (let i = 2; i <= 6; i++) {
        expect(currentNode?.children).toBeDefined();
        currentNode = currentNode?.children?.find(
          (item) => item.name === `Level ${i}`,
        );
        expect(currentNode).toBeDefined();
      }
    });

    it('should handle mixed public and restricted folders', async () => {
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

      // User in department1 only
      await sequelize.models.OrganizationMemberDepartment.create({
        organizationMemberId: member.id,
        departmentId: department1.id,
      });

      // Public folder
      await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Public',
          createdByUserId: user.id,
        },
      });

      // Folder with department1
      const folder1 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Department 1 Folder',
          createdByUserId: user.id,
        },
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: folder1.id,
        departmentId: department1.id,
      });

      // Folder with department2
      const folder2 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Department 2 Folder',
          createdByUserId: user.id,
        },
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: folder2.id,
        departmentId: department2.id,
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getFolderTreeUseCase.execute(params);

      const names = result.map((item) => item.name);
      expect(names).toContain('Public');
      expect(names).toContain('Department 1 Folder');
      expect(names).not.toContain('Department 2 Folder');
    });

    it('should handle user with access to some but not all folders', async () => {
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

      // Create parent with access
      const accessibleParent = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Accessible Parent',
          createdByUserId: user.id,
        },
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: accessibleParent.id,
        departmentId: department.id,
      });

      // Create child without access restriction (inherits parent access)
      await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Accessible Child',
          parentFolderId: accessibleParent.id,
          createdByUserId: user.id,
        },
      });

      // Create restricted parent
      const restrictedParent = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Restricted Parent',
          createdByUserId: user.id,
        },
      });

      const otherDepartment = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Other Department'),
        },
        organizationId: organization.id,
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: restrictedParent.id,
        departmentId: otherDepartment.id,
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getFolderTreeUseCase.execute(params);

      const names = result.map((item) => item.name);
      expect(names).toContain('Accessible Parent');
      expect(names).not.toContain('Restricted Parent');

      const parent = result.find((item) => item.name === 'Accessible Parent');
      const childNames = parent?.children?.map((item) => item.name) || [];
      expect(childNames).toContain('Accessible Child');
    });

    it('should properly sort folders before documents', async () => {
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

      // Create in mixed order
      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Zebra Document',
          createdByUserId: user.id,
        },
      });

      await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Alpha Folder',
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Alpha Document',
          createdByUserId: user.id,
        },
      });

      await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Zebra Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getFolderTreeUseCase.execute(params);

      // Get indices
      const alphaFolderIdx = result.findIndex(
        (item) => item.name === 'Alpha Folder',
      );
      const zebraFolderIdx = result.findIndex(
        (item) => item.name === 'Zebra Folder',
      );
      const alphaDocIdx = result.findIndex(
        (item) => item.name === 'Alpha Document',
      );
      const zebraDocIdx = result.findIndex(
        (item) => item.name === 'Zebra Document',
      );

      // Folders should come before documents
      expect(alphaFolderIdx).toBeLessThan(alphaDocIdx);
      expect(alphaFolderIdx).toBeLessThan(zebraDocIdx);
      expect(zebraFolderIdx).toBeLessThan(alphaDocIdx);
      expect(zebraFolderIdx).toBeLessThan(zebraDocIdx);

      // Verify alphabetical within type
      expect(alphaFolderIdx).toBeLessThan(zebraFolderIdx);
      expect(alphaDocIdx).toBeLessThan(zebraDocIdx);
    });
  });
});
