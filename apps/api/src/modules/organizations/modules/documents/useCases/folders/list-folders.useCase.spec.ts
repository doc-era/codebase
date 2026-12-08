import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { ListFoldersUseCase } from './list-folders.useCase';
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

describe('ListFoldersUseCase', () => {
  let module: TestingModule;
  let listFoldersUseCase: ListFoldersUseCase;
  let sequelize: Sequelize;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListFoldersUseCase],
    }).compile();

    listFoldersUseCase = module.get<ListFoldersUseCase>(ListFoldersUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list root level folders and documents', async () => {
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

      const result = await listFoldersUseCase.execute(params);

      expect(result.folders.length).toBeGreaterThanOrEqual(2);
      expect(result.documents.length).toBeGreaterThanOrEqual(1);

      const folderNames = result.folders.map((f) => f.name);
      expect(folderNames).toContain('Folder A');
      expect(folderNames).toContain('Folder B');

      const documentNames = result.documents.map((d) => d.name);
      expect(documentNames).toContain('Document 1');
    });

    it('should list specific folder contents', async () => {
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
        parentFolderId: parentFolder.id,
        userId: user.id,
      };

      const result = await listFoldersUseCase.execute(params);

      expect(result.folders).toHaveLength(1);
      expect(result.folders[0].name).toBe('Child Folder');
      expect(result.folders[0].parentFolderId).toBe(parentFolder.id);

      expect(result.documents).toHaveLength(1);
      expect(result.documents[0].name).toBe('Document in Parent');
      expect(result.documents[0].folderId).toBe(parentFolder.id);
    });

    it('should verify department filtering', async () => {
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

      // Only user1 is in the department
      await sequelize.models.OrganizationMemberDepartment.create({
        organizationMemberId: member1.id,
        departmentId: department.id,
      });

      // Create folder restricted to department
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

      // Create public folder
      await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Public Folder',
          createdByUserId: user1.id,
        },
      });

      // User1 should see both folders
      const result1 = await listFoldersUseCase.execute({
        organizationId: organization.id,
        userId: user1.id,
      });

      const folder1Names = result1.folders.map((f) => f.name);
      expect(folder1Names).toContain('Restricted Folder');
      expect(folder1Names).toContain('Public Folder');

      // User2 should only see public folder
      const result2 = await listFoldersUseCase.execute({
        organizationId: organization.id,
        userId: user2.id,
      });

      const folder2Names = result2.folders.map((f) => f.name);
      expect(folder2Names).not.toContain('Restricted Folder');
      expect(folder2Names).toContain('Public Folder');
    });

    it('should verify public items visible to all', async () => {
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
          name: 'Public Folder',
          createdByUserId: user1.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Public Document',
          createdByUserId: user1.id,
        },
      });

      // Both users should see the public items
      const result1 = await listFoldersUseCase.execute({
        organizationId: organization.id,
        userId: user1.id,
      });

      const result2 = await listFoldersUseCase.execute({
        organizationId: organization.id,
        userId: user2.id,
      });

      expect(result1.folders.map((f) => f.name)).toContain('Public Folder');
      expect(result1.documents.map((d) => d.name)).toContain('Public Document');

      expect(result2.folders.map((f) => f.name)).toContain('Public Folder');
      expect(result2.documents.map((d) => d.name)).toContain('Public Document');
    });

    it('should verify proper sorting (alphabetical)', async () => {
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
          name: 'Zebra Folder',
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

      await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Beta Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await listFoldersUseCase.execute(params);

      const folderNames = result.folders
        .filter((f) =>
          ['Zebra Folder', 'Alpha Folder', 'Beta Folder'].includes(f.name),
        )
        .map((f) => f.name);

      expect(folderNames).toEqual([
        'Alpha Folder',
        'Beta Folder',
        'Zebra Folder',
      ]);
    });

    it('should verify latest version included in response', async () => {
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
          name: 'Document with Versions',
          createdByUserId: user.id,
        },
      });

      const storageFile1 = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'v1.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const storageFile2 = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'v2.pdf',
          mimeType: 'application/pdf',
          size: 2048,
        },
      });

      await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile1.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile2.id,
          versionNumber: 2,
          uploadedByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await listFoldersUseCase.execute(params);

      const doc = result.documents.find(
        (d) => d.name === 'Document with Versions',
      );

      expect(doc).toBeDefined();
      expect(doc?.latestVersion).toBeDefined();
      expect(doc?.latestVersion?.versionNumber).toBe(2);
      expect(doc?.latestVersion?.storageFile.originalName).toBe('v2.pdf');
    });
  });

  describe('Edge Cases', () => {
    it('should return empty arrays for empty folder', async () => {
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

      const emptyFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Empty Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        parentFolderId: emptyFolder.id,
        userId: user.id,
      };

      const result = await listFoldersUseCase.execute(params);

      expect(result.folders).toHaveLength(0);
      expect(result.documents).toHaveLength(0);
    });

    it('should handle folder with many items', async () => {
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
          name: 'Parent with Many Items',
          createdByUserId: user.id,
        },
      });

      // Create 10 folders
      for (let i = 1; i <= 10; i++) {
        await createDocumentFolder({
          data: {
            organizationId: organization.id,
            name: `Folder ${i}`,
            parentFolderId: parentFolder.id,
            createdByUserId: user.id,
          },
        });
      }

      // Create 10 documents
      for (let i = 1; i <= 10; i++) {
        await createDocument({
          data: {
            organizationId: organization.id,
            name: `Document ${i}`,
            folderId: parentFolder.id,
            createdByUserId: user.id,
          },
        });
      }

      const params = {
        organizationId: organization.id,
        parentFolderId: parentFolder.id,
        userId: user.id,
      };

      const result = await listFoldersUseCase.execute(params);

      expect(result.folders).toHaveLength(10);
      expect(result.documents).toHaveLength(10);
    });

    it('should handle mixed access levels', async () => {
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

      // Create folder with department1
      const folder1 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Folder Dept 1',
          createdByUserId: user.id,
        },
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: folder1.id,
        departmentId: department1.id,
      });

      // Create folder with department2
      const folder2 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Folder Dept 2',
          createdByUserId: user.id,
        },
      });

      await sequelize.models.DocumentFolderDepartment.create({
        documentFolderId: folder2.id,
        departmentId: department2.id,
      });

      // Create public folder
      await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Public Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await listFoldersUseCase.execute(params);

      const folderNames = result.folders.map((f) => f.name);
      expect(folderNames).toContain('Folder Dept 1');
      expect(folderNames).not.toContain('Folder Dept 2');
      expect(folderNames).toContain('Public Folder');
    });

    it('should handle documents with no versions', async () => {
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

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document without Versions',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await listFoldersUseCase.execute(params);

      const doc = result.documents.find(
        (d) => d.name === 'Document without Versions',
      );

      expect(doc).toBeDefined();
      expect(doc?.latestVersion).toBeNull();
    });

    it('should return empty when organization has no content', async () => {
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

      const result = await listFoldersUseCase.execute(params);

      expect(result.folders).toHaveLength(0);
      expect(result.documents).toHaveLength(0);
    });
  });
});
