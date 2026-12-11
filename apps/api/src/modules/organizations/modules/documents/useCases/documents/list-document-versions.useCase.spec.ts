import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { ListDocumentVersionsUseCase } from './list-document-versions.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('ListDocumentVersionsUseCase', () => {
  let module: TestingModule;
  let listDocumentVersionsUseCase: ListDocumentVersionsUseCase;
  let sequelize: Sequelize;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListDocumentVersionsUseCase],
    }).compile();

    listDocumentVersionsUseCase = module.get<ListDocumentVersionsUseCase>(
      ListDocumentVersionsUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  // Helper function to create a document version with storage file and user
  const createVersionWithStorage = async (params: {
    documentId: string;
    versionNumber: number;
    uploadedByUserId: string;
    organizationId: string;
    uploadNotes?: string;
  }) => {
    const storageFile = await createStorageFile({
      data: {
        organizationId: params.organizationId,
        uploadedBy: params.uploadedByUserId,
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
    it('should list versions for document with no versions', async () => {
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

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await listDocumentVersionsUseCase.execute(params);

      expect(result).toMatchObject({
        versions: [],
      });
      expect(result.versions).toHaveLength(0);
    });

    it('should list versions for document with single version', async () => {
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

      const version = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
        uploadNotes: 'Initial version',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await listDocumentVersionsUseCase.execute(params);

      expect(result.versions).toHaveLength(1);
      expect(result.versions[0]).toMatchObject({
        id: version.id,
        versionNumber: 1,
        uploadNotes: 'Initial version',
        createdAt: expect.any(Date),
        uploadedBy: {
          id: user.id,
          firstName: expect.any(String),
          lastName: expect.any(String),
          email: user.email,
        },
        storageFile: {
          id: expect.any(String),
          originalName: expect.any(String),
          mimeType: expect.any(String),
          size: expect.any(Number),
        },
      });
    });

    it('should list versions for document with multiple versions', async () => {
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
        uploadNotes: 'Initial version',
      });

      await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 2,
        uploadedByUserId: user.id,
        organizationId: organization.id,
        uploadNotes: 'Updated version',
      });

      await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 3,
        uploadedByUserId: user.id,
        organizationId: organization.id,
        uploadNotes: 'Latest version',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await listDocumentVersionsUseCase.execute(params);

      expect(result.versions).toHaveLength(3);

      // Verify versions are ordered by version number descending
      expect(result.versions[0].versionNumber).toBe(3);
      expect(result.versions[1].versionNumber).toBe(2);
      expect(result.versions[2].versionNumber).toBe(1);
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
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          documentId: document.id,
          organizationId: organization.id,
        };

        const result = await listDocumentVersionsUseCase.execute(
          params,
          transaction,
        );

        expect(result).toBeDefined();
        expect(result.versions).toHaveLength(1);

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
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
        listDocumentVersionsUseCase.execute(params),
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
        listDocumentVersionsUseCase.execute(params),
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
        listDocumentVersionsUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should exclude deleted versions', async () => {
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
      });

      const version2 = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 2,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 3,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      // Delete version2
      await version2.destroy();

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await listDocumentVersionsUseCase.execute(params);

      expect(result.versions).toHaveLength(2);
      expect(result.versions[0].versionNumber).toBe(3);
      expect(result.versions[1].versionNumber).toBe(1);
    });

    it('should handle large number of versions', async () => {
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

      // Create 10 versions
      for (let i = 1; i <= 10; i++) {
        await createVersionWithStorage({
          documentId: document.id,
          versionNumber: i,
          uploadedByUserId: user.id,
          organizationId: organization.id,
          uploadNotes: `Version ${i}`,
        });
      }

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await listDocumentVersionsUseCase.execute(params);

      expect(result.versions).toHaveLength(10);

      // Verify versions are ordered by version number descending
      expect(result.versions[0].versionNumber).toBe(10);
      expect(result.versions[9].versionNumber).toBe(1);
    });
  });
});
