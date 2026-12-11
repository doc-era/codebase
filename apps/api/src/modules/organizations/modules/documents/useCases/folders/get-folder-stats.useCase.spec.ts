import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetFolderStatsUseCase } from './get-folder-stats.useCase';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('GetFolderStatsUseCase', () => {
  let module: TestingModule;
  let getFolderStatsUseCase: GetFolderStatsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GetFolderStatsUseCase],
    }).compile();

    getFolderStatsUseCase = module.get<GetFolderStatsUseCase>(
      GetFolderStatsUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get stats for empty folder', async () => {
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
          name: 'Empty Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
      };

      const result = await getFolderStatsUseCase.execute(params);

      expect(result.foldersCount).toBe(0);
      expect(result.documentsCount).toBe(0);
    });

    it('should get stats for folder with documents only', async () => {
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
          name: 'Folder with Documents',
          createdByUserId: user.id,
        },
      });

      // Create 3 documents
      for (let i = 1; i <= 3; i++) {
        await createDocument({
          data: {
            organizationId: organization.id,
            name: `Document ${i}`,
            folderId: folder.id,
            createdByUserId: user.id,
          },
        });
      }

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
      };

      const result = await getFolderStatsUseCase.execute(params);

      expect(result.foldersCount).toBe(0);
      expect(result.documentsCount).toBe(3);
    });

    it('should get stats for folder with subfolders only', async () => {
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

      // Create 3 subfolders
      for (let i = 1; i <= 3; i++) {
        await createDocumentFolder({
          data: {
            organizationId: organization.id,
            name: `Subfolder ${i}`,
            parentFolderId: parentFolder.id,
            createdByUserId: user.id,
          },
        });
      }

      const params = {
        folderId: parentFolder.id,
        organizationId: organization.id,
      };

      const result = await getFolderStatsUseCase.execute(params);

      expect(result.foldersCount).toBe(3);
      expect(result.documentsCount).toBe(0);
    });

    it('should get stats for folder with both subfolders and documents', async () => {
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
          name: 'Mixed Folder',
          createdByUserId: user.id,
        },
      });

      // Create 2 subfolders
      for (let i = 1; i <= 2; i++) {
        await createDocumentFolder({
          data: {
            organizationId: organization.id,
            name: `Subfolder ${i}`,
            parentFolderId: folder.id,
            createdByUserId: user.id,
          },
        });
      }

      // Create 3 documents
      for (let i = 1; i <= 3; i++) {
        await createDocument({
          data: {
            organizationId: organization.id,
            name: `Document ${i}`,
            folderId: folder.id,
            createdByUserId: user.id,
          },
        });
      }

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
      };

      const result = await getFolderStatsUseCase.execute(params);

      expect(result.foldersCount).toBe(2);
      expect(result.documentsCount).toBe(3);
    });

    it('should recursively count through nested structure', async () => {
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

      // Create root folder
      const rootFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Root',
          createdByUserId: user.id,
        },
      });

      // Create level 1 folders
      const level1Folder1 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Level 1-1',
          parentFolderId: rootFolder.id,
          createdByUserId: user.id,
        },
      });

      const level1Folder2 = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Level 1-2',
          parentFolderId: rootFolder.id,
          createdByUserId: user.id,
        },
      });

      // Create level 2 folders
      await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Level 2-1',
          parentFolderId: level1Folder1.id,
          createdByUserId: user.id,
        },
      });

      // Create documents at various levels
      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Doc in Root',
          folderId: rootFolder.id,
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Doc in Level 1-1',
          folderId: level1Folder1.id,
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Doc in Level 1-2',
          folderId: level1Folder2.id,
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: rootFolder.id,
        organizationId: organization.id,
      };

      const result = await getFolderStatsUseCase.execute(params);

      // Should count: Level 1-1, Level 1-2, Level 2-1 = 3 folders
      expect(result.foldersCount).toBe(3);
      // Should count: Doc in Root, Doc in Level 1-1, Doc in Level 1-2 = 3 documents
      expect(result.documentsCount).toBe(3);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when folder not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        folderId: randomUUID(),
        organizationId: organization.id,
      };

      await expect(getFolderStatsUseCase.execute(params)).rejects.toMatchObject(
        { status: 404, code: 'errors.documents.folderNotFound' },
      );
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
          organizationId: organization2.id,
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
      };

      await expect(getFolderStatsUseCase.execute(params)).rejects.toMatchObject(
        { status: 404, code: 'errors.documents.folderNotFound' },
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle deep nested structure (5+ levels)', async () => {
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

      const rootFolderId = currentFolder.id;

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

        // Add a document at each level
        await createDocument({
          data: {
            organizationId: organization.id,
            name: `Document Level ${i}`,
            folderId: currentFolder.id,
            createdByUserId: user.id,
          },
        });
      }

      const params = {
        folderId: rootFolderId,
        organizationId: organization.id,
      };

      const result = await getFolderStatsUseCase.execute(params);

      // 5 subfolders (levels 2-6)
      expect(result.foldersCount).toBe(5);
      // 5 documents (one at each level 2-6)
      expect(result.documentsCount).toBe(5);
    });

    it('should handle large number of subfolders and documents', async () => {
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
          name: 'Large Folder',
          createdByUserId: user.id,
        },
      });

      // Create 15 subfolders
      for (let i = 1; i <= 15; i++) {
        await createDocumentFolder({
          data: {
            organizationId: organization.id,
            name: `Subfolder ${i}`,
            parentFolderId: folder.id,
            createdByUserId: user.id,
          },
        });
      }

      // Create 20 documents
      for (let i = 1; i <= 20; i++) {
        await createDocument({
          data: {
            organizationId: organization.id,
            name: `Document ${i}`,
            folderId: folder.id,
            createdByUserId: user.id,
          },
        });
      }

      const params = {
        folderId: folder.id,
        organizationId: organization.id,
      };

      const result = await getFolderStatsUseCase.execute(params);

      expect(result.foldersCount).toBe(15);
      expect(result.documentsCount).toBe(20);
    });

    it('should handle mixed content at various levels', async () => {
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

      // Create root folder
      const rootFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Root',
          createdByUserId: user.id,
        },
      });

      // Create 3 level 1 folders with documents
      for (let i = 1; i <= 3; i++) {
        const level1Folder = await createDocumentFolder({
          data: {
            organizationId: organization.id,
            name: `Level 1-${i}`,
            parentFolderId: rootFolder.id,
            createdByUserId: user.id,
          },
        });

        // Add 2 documents to each level 1 folder
        for (let j = 1; j <= 2; j++) {
          await createDocument({
            data: {
              organizationId: organization.id,
              name: `Doc L1-${i} D${j}`,
              folderId: level1Folder.id,
              createdByUserId: user.id,
            },
          });
        }

        // Add 2 level 2 folders to each level 1 folder
        for (let k = 1; k <= 2; k++) {
          await createDocumentFolder({
            data: {
              organizationId: organization.id,
              name: `Level 2-${i}-${k}`,
              parentFolderId: level1Folder.id,
              createdByUserId: user.id,
            },
          });
        }
      }

      const params = {
        folderId: rootFolder.id,
        organizationId: organization.id,
      };

      const result = await getFolderStatsUseCase.execute(params);

      // 3 level 1 folders + (3 * 2) level 2 folders = 9 folders
      expect(result.foldersCount).toBe(9);
      // 3 level 1 folders * 2 documents each = 6 documents
      expect(result.documentsCount).toBe(6);
    });

    it('should only count folders and documents in same organization', async () => {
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

      // Create folder in org1
      const folder1 = await createDocumentFolder({
        data: {
          organizationId: organization1.id,
          name: 'Folder Org 1',
          createdByUserId: user.id,
        },
      });

      await createDocumentFolder({
        data: {
          organizationId: organization1.id,
          name: 'Subfolder Org 1',
          parentFolderId: folder1.id,
          createdByUserId: user.id,
        },
      });

      await createDocument({
        data: {
          organizationId: organization1.id,
          name: 'Document Org 1',
          folderId: folder1.id,
          createdByUserId: user.id,
        },
      });

      // Create folder in org2 (should not be counted)
      await createDocumentFolder({
        data: {
          organizationId: organization2.id,
          name: 'Folder Org 2',
          createdByUserId: user.id,
        },
      });

      const params = {
        folderId: folder1.id,
        organizationId: organization1.id,
      };

      const result = await getFolderStatsUseCase.execute(params);

      // Should only count org1 content
      expect(result.foldersCount).toBe(1);
      expect(result.documentsCount).toBe(1);
    });
  });
});
