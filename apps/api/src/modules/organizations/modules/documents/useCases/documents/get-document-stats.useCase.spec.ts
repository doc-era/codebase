import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetDocumentStatsUseCase } from './get-document-stats.useCase';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('GetDocumentStatsUseCase', () => {
  let module: TestingModule;
  let getDocumentStatsUseCase: GetDocumentStatsUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GetDocumentStatsUseCase],
    }).compile();

    getDocumentStatsUseCase = module.get<GetDocumentStatsUseCase>(
      GetDocumentStatsUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  // Helper function to create a document version with storage file
  const createVersionWithStorage = async (params: {
    documentId: string;
    versionNumber: number;
    uploadedByUserId: string;
    organizationId: string;
    size?: number;
    uploadNotes?: string;
  }) => {
    const storageFile = await createStorageFile({
      data: {
        organizationId: params.organizationId,
        uploadedBy: params.uploadedByUserId,
        size: params.size !== undefined ? params.size : 1024,
      },
    });

    return await createDocumentVersion({
      data: {
        documentId: params.documentId,
        versionNumber: params.versionNumber,
        uploadedByUserId: params.uploadedByUserId,
        storageFileId: storageFile.id,
        uploadNotes: params.uploadNotes || null,
      },
    });
  };

  describe('Success Cases', () => {
    it('should get stats for document with single version', async () => {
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
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
        size: 2048,
        uploadNotes: 'Initial version',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await getDocumentStatsUseCase.execute(params);

      expect(result).toMatchObject({
        versionsCount: 1,
        totalSizeBytes: 2048,
      });
    });

    it('should get stats for document with multiple versions', async () => {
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
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
        size: 1024,
        uploadNotes: 'Initial version',
      });

      await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 2,
        uploadedByUserId: user.id,
        organizationId: organization.id,
        size: 2048,
        uploadNotes: 'Updated version',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await getDocumentStatsUseCase.execute(params);

      expect(result).toMatchObject({
        versionsCount: 2,
        totalSizeBytes: 3072, // 1024 + 2048
      });
    });

    it('should calculate total size correctly with different file sizes', async () => {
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
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
        size: 512,
      });

      await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 2,
        uploadedByUserId: user.id,
        organizationId: organization.id,
        size: 1024,
      });

      await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 3,
        uploadedByUserId: user.id,
        organizationId: organization.id,
        size: 2048,
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await getDocumentStatsUseCase.execute(params);

      expect(result).toMatchObject({
        versionsCount: 3,
        totalSizeBytes: 3584, // 512 + 1024 + 2048
      });
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when document not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        documentId: randomUUID(),
        organizationId: organization.id,
      };

      await expect(
        getDocumentStatsUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });

    it('should throw error when document is deleted', async () => {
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
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      // Delete the document
      await document.destroy();

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      await expect(
        getDocumentStatsUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });

    it('should throw error when organizationId does not match', async () => {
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

      const document = await createDocument({
        data: {
          organizationId: organization1.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization2.id, // Different organization
      };

      await expect(
        getDocumentStatsUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle document with deleted versions', async () => {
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
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const version1 = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
        size: 1024,
      });

      await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 2,
        uploadedByUserId: user.id,
        organizationId: organization.id,
        size: 2048,
      });

      // Delete the first version
      await version1.destroy();

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await getDocumentStatsUseCase.execute(params);

      expect(result).toMatchObject({
        versionsCount: 1, // Only non-deleted versions
        totalSizeBytes: 2048,
      });
    });

    it('should handle document with single small file', async () => {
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
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
        size: 256,
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await getDocumentStatsUseCase.execute(params);

      expect(result).toMatchObject({
        versionsCount: 1,
        totalSizeBytes: 256,
      });
    });
  });
});
