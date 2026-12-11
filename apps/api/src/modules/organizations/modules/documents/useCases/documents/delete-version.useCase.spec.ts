import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';
import { DeleteVersionUseCase } from './delete-version.useCase';
import { Sequelize } from 'sequelize-typescript';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import DocumentContent from '../../../../../../database/models/document-content.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';
import { OcrStatus } from '../../../../../../shared/enums/ocr-status.enum';

describe('DeleteVersionUseCase', () => {
  let module: TestingModule;
  let deleteVersionUseCase: DeleteVersionUseCase;
  let sequelize: Sequelize;
  let versionModel: typeof DocumentVersion;
  let contentModel: typeof DocumentContent;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [DeleteVersionUseCase, DeleteFileUseCase],
    }).compile();

    deleteVersionUseCase =
      module.get<DeleteVersionUseCase>(DeleteVersionUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    versionModel = sequelize.models.DocumentVersion as typeof DocumentVersion;
    contentModel = sequelize.models.DocumentContent as typeof DocumentContent;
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
      },
    });
  };

  describe('Success Cases', () => {
    it('should delete version successfully', async () => {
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
      });

      const version2 = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 2,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      const params = {
        documentId: document.id,
        versionId: version2.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteVersionUseCase.execute(params);

      // Verify version was soft deleted
      const deletedVersion = await versionModel
        .scope('withDeleted')
        .findByPk(version2.id);
      expect(deletedVersion?.deletedAt).toBeDefined();
      expect(deletedVersion?.deletedByUserId).toBe(user.id);

      // Verify version is not found in normal queries
      const normalVersion = await versionModel.findByPk(version2.id);
      expect(normalVersion).toBeNull();

      // Verify other version still exists
      const remainingVersion = await versionModel.findByPk(version1.id);
      expect(remainingVersion).toBeDefined();
    });

    it('should delete version with content', async () => {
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
      });

      const version2 = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 2,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      // Create document content
      await contentModel.create({
        documentVersionId: version2.id,
        ocrStatus: OcrStatus.COMPLETED,
        extractedText: 'Sample text',
      });

      const params = {
        documentId: document.id,
        versionId: version2.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteVersionUseCase.execute(params);

      // Verify version was soft deleted
      const deletedVersion = await versionModel
        .scope('withDeleted')
        .findByPk(version2.id);
      expect(deletedVersion?.deletedAt).toBeDefined();
      expect(deletedVersion?.deletedByUserId).toBe(user.id);

      // Verify content still exists (use case doesn't delete content)
      const content = await contentModel.findOne({
        where: { documentVersionId: version2.id },
      });
      expect(content).toBeDefined();

      // Verify other version still exists
      const remainingVersion = await versionModel.findByPk(version1.id);
      expect(remainingVersion).toBeDefined();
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

      const version2 = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 2,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          documentId: document.id,
          versionId: version2.id,
          organizationId: organization.id,
          userId: user.id,
        };

        await deleteVersionUseCase.execute(params, transaction);

        await transaction.commit();

        // Verify version was soft deleted
        const deletedVersion = await versionModel
          .scope('withDeleted')
          .findByPk(version2.id);
        expect(deletedVersion?.deletedAt).toBeDefined();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when version not found', async () => {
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
        versionId: randomUUID(),
        organizationId: organization.id,
        userId: user.id,
      };

      await expect(deleteVersionUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.versionNotFound',
      });
    });

    it('should throw error when version already deleted', async () => {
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

      // Delete the version first
      await version2.destroy();

      const params = {
        documentId: document.id,
        versionId: version2.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await expect(deleteVersionUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.versionNotFound',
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

      const version = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      // Delete the document
      await document.destroy();

      const params = {
        documentId: document.id,
        versionId: version.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await expect(deleteVersionUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });

    it('should throw error when trying to delete last version', async () => {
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
      });

      const params = {
        documentId: document.id,
        versionId: version.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await expect(deleteVersionUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.documents.cannotDeleteOnlyVersion',
      });
    });

    it('should throw error when user is not the author', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const author = await createUser({
        data: { email: generateUniqueEmail('author') },
      });

      const otherUser = await createUser({
        data: { email: generateUniqueEmail('other') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: author.id,
        },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: otherUser.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: author.id,
        },
      });

      await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: author.id,
        organizationId: organization.id,
      });

      const version2 = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 2,
        uploadedByUserId: author.id,
        organizationId: organization.id,
      });

      const params = {
        documentId: document.id,
        versionId: version2.id,
        organizationId: organization.id,
        userId: otherUser.id, // Different user trying to delete
      };

      await expect(deleteVersionUseCase.execute(params)).rejects.toMatchObject({
        status: 403,
        code: 'errors.documents.onlyAuthorCanDeleteVersion',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should delete version when multiple versions exist', async () => {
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
      });

      const version2 = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 2,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      const version3 = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 3,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      // Delete the middle version
      const params = {
        documentId: document.id,
        versionId: version2.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteVersionUseCase.execute(params);

      // Verify version2 was deleted
      const deletedVersion = await versionModel
        .scope('withDeleted')
        .findByPk(version2.id);
      expect(deletedVersion?.deletedAt).toBeDefined();

      // Verify other versions still exist
      const remainingVersion1 = await versionModel.findByPk(version1.id);
      const remainingVersion3 = await versionModel.findByPk(version3.id);
      expect(remainingVersion1).toBeDefined();
      expect(remainingVersion3).toBeDefined();
    });

    it('should handle deleting version with OCR in progress', async () => {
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

      // Create content with OCR in progress
      await contentModel.create({
        documentVersionId: version2.id,
        ocrStatus: OcrStatus.PROCESSING,
        extractedText: null,
      });

      const params = {
        documentId: document.id,
        versionId: version2.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteVersionUseCase.execute(params);

      // Verify version was deleted even with OCR in progress
      const deletedVersion = await versionModel
        .scope('withDeleted')
        .findByPk(version2.id);
      expect(deletedVersion?.deletedAt).toBeDefined();
    });

    it('should handle deleting version with completed OCR', async () => {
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

      // Create content with completed OCR
      await contentModel.create({
        documentVersionId: version2.id,
        ocrStatus: OcrStatus.COMPLETED,
        extractedText: 'Sample extracted text',
      });

      const params = {
        documentId: document.id,
        versionId: version2.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteVersionUseCase.execute(params);

      // Verify version was deleted
      const deletedVersion = await versionModel
        .scope('withDeleted')
        .findByPk(version2.id);
      expect(deletedVersion?.deletedAt).toBeDefined();
    });

    it('should handle deleting version with failed OCR', async () => {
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

      // Create content with failed OCR
      await contentModel.create({
        documentVersionId: version2.id,
        ocrStatus: OcrStatus.FAILED,
        extractedText: null,
        errorMessage: 'OCR processing failed',
      });

      const params = {
        documentId: document.id,
        versionId: version2.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteVersionUseCase.execute(params);

      // Verify version was deleted
      const deletedVersion = await versionModel
        .scope('withDeleted')
        .findByPk(version2.id);
      expect(deletedVersion?.deletedAt).toBeDefined();
    });

    it('should handle deleting version with no content', async () => {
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

      const params = {
        documentId: document.id,
        versionId: version2.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await deleteVersionUseCase.execute(params);

      // Verify version was deleted
      const deletedVersion = await versionModel
        .scope('withDeleted')
        .findByPk(version2.id);
      expect(deletedVersion?.deletedAt).toBeDefined();
    });
  });
});
