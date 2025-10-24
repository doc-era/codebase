import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { UploadVersionUseCase } from './upload-version.useCase';
import { CheckProductActiveUseCase } from '../../../document-intelligence/useCases/check-product-active.useCase';
import { ScheduleTaskUseCase } from '../../../../../tasks/useCases/schedule-task.useCase';
import { Sequelize } from 'sequelize-typescript';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import DocumentContent from '../../../../../../database/models/document-content.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('UploadVersionUseCase', () => {
  let module: TestingModule;
  let uploadVersionUseCase: UploadVersionUseCase;
  let sequelize: Sequelize;
  let versionModel: typeof DocumentVersion;
  let contentModel: typeof DocumentContent;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    uploadVersionUseCase =
      module.get<UploadVersionUseCase>(UploadVersionUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    versionModel = sequelize.models.DocumentVersion as typeof DocumentVersion;
    contentModel = sequelize.models.DocumentContent as typeof DocumentContent;
  });

  afterEach(async () => {
    await module.close();
  });

  // Helper function to create version with storage file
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

    return await versionModel.create({
      documentId: params.documentId,
      versionNumber: params.versionNumber,
      storageFileId: storageFile.id,
      uploadedByUserId: params.uploadedByUserId,
    });
  };

  describe('Success Cases', () => {
    it('should upload version for document with no existing versions', async () => {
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

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      // Mock CheckProductActiveUseCase to return true
      const checkProductActiveUseCase = module.get(CheckProductActiveUseCase);
      jest.spyOn(checkProductActiveUseCase, 'execute').mockResolvedValue(true);

      // Mock ScheduleTaskUseCase
      const scheduleTaskUseCase = module.get(ScheduleTaskUseCase);
      const scheduleTaskSpy = jest.spyOn(scheduleTaskUseCase, 'execute');

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
        uploadNotes: 'Initial version',
      };

      const result = await uploadVersionUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        documentId: document.id,
        versionNumber: 1,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
        uploadNotes: 'Initial version',
      });

      // Verify version was created in database
      const version = await versionModel.findByPk(result.id);
      expect(version).toBeDefined();
      expect(version?.versionNumber).toBe(1);
      expect(version?.storageFileId).toBe(storageFile.id);

      // Verify OCR task was scheduled
      expect(scheduleTaskSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          taskType: 'process_document_ocr',
          payload: expect.objectContaining({
            documentVersionId: result.id,
            storageFileId: storageFile.id,
            organizationId: organization.id,
          }),
        }),
        expect.anything(), // transaction
      );

      // Verify document content was created
      const content = await contentModel.findOne({
        where: { documentVersionId: result.id },
      });
      expect(content).toBeDefined();
      expect(content?.ocrStatus).toBe('pending');
    });

    it('should upload version for document with existing versions', async () => {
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

      // Create first version
      await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test-v2.pdf',
          mimeType: 'application/pdf',
          size: 2048,
        },
      });

      // Mock CheckProductActiveUseCase to return false (no OCR)
      const checkProductActiveUseCase = module.get(CheckProductActiveUseCase);
      jest.spyOn(checkProductActiveUseCase, 'execute').mockResolvedValue(false);

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
        uploadNotes: 'Second version',
      };

      const result = await uploadVersionUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        documentId: document.id,
        versionNumber: 2,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
        uploadNotes: 'Second version',
      });

      // Verify version number was incremented
      const version = await versionModel.findByPk(result.id);
      expect(version?.versionNumber).toBe(2);
    });

    it('should upload version without OCR when product inactive', async () => {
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

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      // Mock CheckProductActiveUseCase to return false
      const checkProductActiveUseCase = module.get(CheckProductActiveUseCase);
      jest.spyOn(checkProductActiveUseCase, 'execute').mockResolvedValue(false);

      // Mock ScheduleTaskUseCase
      const scheduleTaskUseCase = module.get(ScheduleTaskUseCase);
      const scheduleTaskSpy = jest.spyOn(scheduleTaskUseCase, 'execute');

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
      };

      const result = await uploadVersionUseCase.execute(params);

      expect(result).toBeDefined();
      expect(result.versionNumber).toBe(1);

      // Verify OCR task was NOT scheduled
      expect(scheduleTaskSpy).not.toHaveBeenCalledWith(
        expect.objectContaining({
          taskType: 'PROCESS_DOCUMENT_OCR',
        }),
      );

      // Verify no document content was created
      const content = await contentModel.findOne({
        where: { documentVersionId: result.id },
      });
      expect(content).toBeNull();
    });

    it('should upload version with optional fields', async () => {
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

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      // Mock CheckProductActiveUseCase to return false
      const checkProductActiveUseCase = module.get(CheckProductActiveUseCase);
      jest.spyOn(checkProductActiveUseCase, 'execute').mockResolvedValue(false);

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
        uploadNotes: 'Updated version with notes',
      };

      const result = await uploadVersionUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        documentId: document.id,
        versionNumber: 1,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
        uploadNotes: 'Updated version with notes',
      });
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

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      // Mock CheckProductActiveUseCase to return false
      const checkProductActiveUseCase = module.get(CheckProductActiveUseCase);
      jest.spyOn(checkProductActiveUseCase, 'execute').mockResolvedValue(false);

      const transaction = await sequelize.transaction();

      try {
        const params = {
          documentId: document.id,
          organizationId: organization.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
        };

        const result = await uploadVersionUseCase.execute(params, transaction);

        expect(result).toBeDefined();
        expect(result.documentId).toBe(document.id);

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

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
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

      const params = {
        documentId: randomUUID(),
        organizationId: organization.id,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
      };

      await expect(uploadVersionUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw error when storage file not found', async () => {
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
        storageFileId: randomUUID(),
        uploadedByUserId: user.id,
      };

      await expect(uploadVersionUseCase.execute(params)).rejects.toThrow(
        BadRequestException,
      );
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

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      // Delete the document
      await document.destroy();

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
      };

      await expect(uploadVersionUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw error when storage file is deleted', async () => {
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

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      // Delete the storage file
      await storageFile.destroy();

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
      };

      return expect(uploadVersionUseCase.execute(params)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle version number increment correctly', async () => {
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

      // Create multiple versions
      await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      await createVersionWithStorage({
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

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test-v4.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      // Mock CheckProductActiveUseCase to return false
      const checkProductActiveUseCase = module.get(CheckProductActiveUseCase);
      jest.spyOn(checkProductActiveUseCase, 'execute').mockResolvedValue(false);

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
      };

      const result = await uploadVersionUseCase.execute(params);

      expect(result.versionNumber).toBe(4);
    });

    it('should handle deleted versions in version number calculation', async () => {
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

      // Create versions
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

      // Delete the second version
      await version2.destroy();

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test-v4.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      // Mock CheckProductActiveUseCase to return false
      const checkProductActiveUseCase = module.get(CheckProductActiveUseCase);
      jest.spyOn(checkProductActiveUseCase, 'execute').mockResolvedValue(false);

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
      };

      const result = await uploadVersionUseCase.execute(params);

      // Should still increment to 4, not 3
      expect(result.versionNumber).toBe(4);
    });

    it('should handle concurrent version uploads', async () => {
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

      const storageFile1 = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test1.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const storageFile2 = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test2.pdf',
          mimeType: 'application/pdf',
          size: 2048,
        },
      });

      // Mock CheckProductActiveUseCase to return false
      const checkProductActiveUseCase = module.get(CheckProductActiveUseCase);
      jest.spyOn(checkProductActiveUseCase, 'execute').mockResolvedValue(false);

      // Upload two versions concurrently
      const [result1, result2] = await Promise.all([
        uploadVersionUseCase.execute({
          documentId: document.id,
          organizationId: organization.id,
          storageFileId: storageFile1.id,
          uploadedByUserId: user.id,
        }),
        uploadVersionUseCase.execute({
          documentId: document.id,
          organizationId: organization.id,
          storageFileId: storageFile2.id,
          uploadedByUserId: user.id,
        }),
      ]);

      // Both should be created successfully
      expect(result1).toBeDefined();
      expect(result2).toBeDefined();
      expect(result1.id).not.toBe(result2.id);

      // Version numbers should be different
      expect(result1.versionNumber).not.toBe(result2.versionNumber);
    });
  });
});
