import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { DocumentVersionCreatedPublisher } from '../../events/documentVersionCreated.publisher';
import { UploadVersionUseCase } from './upload-version.useCase';
import { CheckProductActiveUseCase } from '../../../products/useCases/check-product-active.useCase';
import { Sequelize } from 'sequelize-typescript';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { DOCUMENT_EXCHANGE } from '../../../../../events/exchanges';

describe('UploadVersionUseCase', () => {
  let module: TestingModule;
  let uploadVersionUseCase: UploadVersionUseCase;
  let sequelize: Sequelize;
  let versionModel: typeof DocumentVersion;

  let amqpConnection: AmqpConnection;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        UploadVersionUseCase,
        CheckProductActiveUseCase,
        DocumentVersionCreatedPublisher,
      ],
    }).compile();

    uploadVersionUseCase =
      module.get<UploadVersionUseCase>(UploadVersionUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    amqpConnection = module.get<AmqpConnection>(AmqpConnection);

    versionModel = sequelize.models.DocumentVersion as typeof DocumentVersion;
  });

  afterAll(async () => {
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

      expect(amqpConnection.publish).toHaveBeenCalledWith(
        DOCUMENT_EXCHANGE,
        'document.version.created',
        expect.objectContaining({
          documentVersionId: result.id,
          storageFileId: storageFile.id,
          organizationId: organization.id,
          mimeType: 'application/pdf',
        }),
        expect.anything(),
      );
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

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
      };

      const result = await uploadVersionUseCase.execute(params);

      expect(result).toBeDefined();
      expect(result.versionNumber).toBe(1);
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
  });

  describe('Failure Cases', () => {
    it("rejects another organization's storage file", async () => {
      const [orgA, orgB] = await Promise.all([
        createOrganization({ data: { name: generateUniqueOrgName() } }),
        createOrganization({ data: { name: generateUniqueOrgName() } }),
      ]);
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      await createOrganizationMember({
        data: { organizationId: orgA.id, userId: user.id },
      });
      const document = await createDocument({
        data: { organizationId: orgA.id, createdByUserId: user.id },
      });
      const foreignFile = await createStorageFile({
        data: { organizationId: orgB.id, uploadedBy: user.id },
      });

      await expect(
        uploadVersionUseCase.execute({
          documentId: document.id,
          organizationId: orgA.id,
          storageFileId: foreignFile.id,
          uploadedByUserId: user.id,
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.documents.storageFileNotFound',
      });

      expect(
        await DocumentVersion.unscoped().count({
          where: { storageFileId: foreignFile.id },
        }),
      ).toBe(0);
    });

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

      await expect(uploadVersionUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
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

      await expect(uploadVersionUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.documents.storageFileNotFound',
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

      await expect(uploadVersionUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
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

      return expect(uploadVersionUseCase.execute(params)).rejects.toMatchObject(
        { status: 400, code: 'errors.documents.storageFileNotFound' },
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
  });
});
