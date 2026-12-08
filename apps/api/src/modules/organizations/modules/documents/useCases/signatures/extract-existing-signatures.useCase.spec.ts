import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { ExtractExistingSignaturesUseCase } from './extract-existing-signatures.useCase';
import { PdfSignatureExtractorService } from '../../../document-signer/services/pdf-signature-extractor.service';
import { GetFileUseCase } from '../../../../../storage/useCases/getFile.useCase';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';
import { Sequelize } from 'sequelize-typescript';
import DocumentVersionExistingSignature from '../../../../../../database/models/document-version-existing-signature.model';

describe('ExtractExistingSignaturesUseCase', () => {
  let module: TestingModule;
  let extractExistingSignaturesUseCase: ExtractExistingSignaturesUseCase;
  let pdfSignatureExtractorService: PdfSignatureExtractorService;
  let getFileUseCase: GetFileUseCase;
  let sequelize: Sequelize;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        ExtractExistingSignaturesUseCase,
        PdfSignatureExtractorService,
        GetFileUseCase,
      ],
    }).compile();

    extractExistingSignaturesUseCase =
      module.get<ExtractExistingSignaturesUseCase>(
        ExtractExistingSignaturesUseCase,
      );
    pdfSignatureExtractorService = module.get<PdfSignatureExtractorService>(
      PdfSignatureExtractorService,
    );
    getFileUseCase = module.get<GetFileUseCase>(GetFileUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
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
    mimeType?: string;
  }) => {
    const storageFile = await createStorageFile({
      data: {
        organizationId: params.organizationId,
        uploadedBy: params.uploadedByUserId,
        mimeType: params.mimeType || 'application/pdf',
      },
    });

    const version = await createDocumentVersion({
      data: {
        documentId: params.documentId,
        versionNumber: params.versionNumber,
        uploadedByUserId: params.uploadedByUserId,
        storageFileId: storageFile.id,
      },
    });

    return { version, storageFile };
  };

  describe('Success Cases', () => {
    it('should extract and save multiple signatures successfully', async () => {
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

      const { version, storageFile } = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      // Mock GetFileUseCase to return a buffer
      const mockPdfBuffer = Buffer.from('fake-pdf-content');
      jest.spyOn(getFileUseCase, 'execute').mockResolvedValue(mockPdfBuffer);

      // Mock PdfSignatureExtractorService to return multiple signatures
      const mockSignatures = [
        {
          signerName: 'John Doe',
          signerOrganization: 'Acme Corp',
          signingTime: new Date('2024-01-01'),
          certificateIssuer: 'Test CA',
          certificateSerialNumber: '123456',
          certificateValidFrom: new Date('2023-01-01'),
          certificateValidTo: new Date('2025-01-01'),
          signatureReason: 'Approval',
          signatureLocation: 'New York',
          signatureContactInfo: 'john@example.com',
          signatureFieldName: 'Signature1',
          metadata: { custom: 'data' },
          extractionError: null,
        },
        {
          signerName: 'Jane Smith',
          signerOrganization: 'Tech Inc',
          signingTime: new Date('2024-01-02'),
          certificateIssuer: 'Test CA 2',
          certificateSerialNumber: '789012',
          certificateValidFrom: new Date('2023-01-01'),
          certificateValidTo: new Date('2025-01-01'),
          signatureReason: 'Review',
          signatureLocation: 'San Francisco',
          signatureContactInfo: 'jane@example.com',
          signatureFieldName: 'Signature2',
          metadata: null,
          extractionError: null,
        },
      ];

      jest
        .spyOn(pdfSignatureExtractorService, 'extractSignatures')
        .mockResolvedValue(mockSignatures);

      const params = {
        documentVersionId: version.id,
        storageFileId: storageFile.id,
        organizationId: organization.id,
      };

      const result = await extractExistingSignaturesUseCase.execute(params);

      expect(result).toMatchObject({
        signaturesFound: 2,
        signaturesSaved: 2,
        errors: [],
      });

      // Verify signatures were saved to database
      const savedSignatures = await DocumentVersionExistingSignature.findAll({
        where: { documentVersionId: version.id },
      });

      expect(savedSignatures).toHaveLength(2);
      expect(savedSignatures[0]).toMatchObject({
        signerName: 'John Doe',
        signerOrganization: 'Acme Corp',
      });
      expect(savedSignatures[1]).toMatchObject({
        signerName: 'Jane Smith',
        signerOrganization: 'Tech Inc',
      });

      // Verify GetFileUseCase was called with correct key
      expect(getFileUseCase.execute).toHaveBeenCalledWith({
        key: storageFile.key,
      });

      // Verify PdfSignatureExtractorService was called with buffer
      expect(
        pdfSignatureExtractorService.extractSignatures,
      ).toHaveBeenCalledWith(mockPdfBuffer);
    });

    it('should extract and save single signature successfully', async () => {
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

      const { version, storageFile } = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      const mockPdfBuffer = Buffer.from('fake-pdf-content');
      jest.spyOn(getFileUseCase, 'execute').mockResolvedValue(mockPdfBuffer);

      const mockSignature = [
        {
          signerName: 'Test Signer',
          signerOrganization: null,
          signingTime: new Date(),
          certificateIssuer: 'Test CA',
          certificateSerialNumber: '999',
          certificateValidFrom: new Date(),
          certificateValidTo: new Date(),
          signatureReason: null,
          signatureLocation: null,
          signatureContactInfo: null,
          signatureFieldName: 'Sig1',
          metadata: null,
          extractionError: null,
        },
      ];

      jest
        .spyOn(pdfSignatureExtractorService, 'extractSignatures')
        .mockResolvedValue(mockSignature);

      const params = {
        documentVersionId: version.id,
        storageFileId: storageFile.id,
        organizationId: organization.id,
      };

      const result = await extractExistingSignaturesUseCase.execute(params);

      expect(result).toMatchObject({
        signaturesFound: 1,
        signaturesSaved: 1,
        errors: [],
      });
    });

    it('should skip non-PDF files gracefully', async () => {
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

      const { version, storageFile } = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
        mimeType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });

      // Create spies before the test
      const getFileSpy = jest.spyOn(getFileUseCase, 'execute');
      const extractSpy = jest.spyOn(
        pdfSignatureExtractorService,
        'extractSignatures',
      );

      const params = {
        documentVersionId: version.id,
        storageFileId: storageFile.id,
        organizationId: organization.id,
      };

      const result = await extractExistingSignaturesUseCase.execute(params);

      expect(result).toMatchObject({
        signaturesFound: 0,
        signaturesSaved: 0,
        errors: [],
      });

      // Verify GetFileUseCase was NOT called
      expect(getFileSpy).not.toHaveBeenCalled();

      // Verify PdfSignatureExtractorService was NOT called
      expect(extractSpy).not.toHaveBeenCalled();
    });

    it('should return zero when no signatures found in PDF', async () => {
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

      const { version, storageFile } = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      const mockPdfBuffer = Buffer.from('fake-pdf-content');
      jest.spyOn(getFileUseCase, 'execute').mockResolvedValue(mockPdfBuffer);

      // Mock empty signatures array
      jest
        .spyOn(pdfSignatureExtractorService, 'extractSignatures')
        .mockResolvedValue([]);

      const params = {
        documentVersionId: version.id,
        storageFileId: storageFile.id,
        organizationId: organization.id,
      };

      const result = await extractExistingSignaturesUseCase.execute(params);

      expect(result).toMatchObject({
        signaturesFound: 0,
        signaturesSaved: 0,
        errors: [],
      });

      // Verify no signatures were saved to database
      const savedSignatures = await DocumentVersionExistingSignature.findAll({
        where: { documentVersionId: version.id },
      });

      expect(savedSignatures).toHaveLength(0);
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

      const { version, storageFile } = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      const mockPdfBuffer = Buffer.from('fake-pdf-content');
      jest.spyOn(getFileUseCase, 'execute').mockResolvedValue(mockPdfBuffer);

      const mockSignature = [
        {
          signerName: 'Transaction Test',
          signerOrganization: null,
          signingTime: new Date(),
          certificateIssuer: 'Test CA',
          certificateSerialNumber: '111',
          certificateValidFrom: new Date(),
          certificateValidTo: new Date(),
          signatureReason: null,
          signatureLocation: null,
          signatureContactInfo: null,
          signatureFieldName: 'Sig1',
          metadata: null,
          extractionError: null,
        },
      ];

      jest
        .spyOn(pdfSignatureExtractorService, 'extractSignatures')
        .mockResolvedValue(mockSignature);

      const transaction = await sequelize.transaction();

      try {
        const params = {
          documentVersionId: version.id,
          storageFileId: storageFile.id,
          organizationId: organization.id,
        };

        const result = await extractExistingSignaturesUseCase.execute(
          params,
          transaction,
        );

        expect(result).toBeDefined();
        expect(result.signaturesFound).toBe(1);
        expect(result.signaturesSaved).toBe(1);

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Failure Cases', () => {
    it('should return error when storage file not found', async () => {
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

      // Create a valid storage file first
      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          uploadedBy: user.id,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
          storageFileId: storageFile.id,
        },
      });

      // Use a non-existent storage file ID
      const nonExistentStorageFileId = randomUUID();

      const params = {
        documentVersionId: version.id,
        storageFileId: nonExistentStorageFileId,
        organizationId: organization.id,
      };

      const result = await extractExistingSignaturesUseCase.execute(params);

      expect(result).toMatchObject({
        signaturesFound: 0,
        signaturesSaved: 0,
      });
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain('Storage file');
      expect(result.errors[0]).toContain('not found');
    });
  });

  describe('Edge Cases', () => {
    it('should handle signature with extraction error', async () => {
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

      const { version, storageFile } = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      const mockPdfBuffer = Buffer.from('fake-pdf-content');
      jest.spyOn(getFileUseCase, 'execute').mockResolvedValue(mockPdfBuffer);

      const mockSignatureWithError = [
        {
          signerName: null,
          signerOrganization: null,
          signingTime: null,
          certificateIssuer: null,
          certificateSerialNumber: null,
          certificateValidFrom: null,
          certificateValidTo: null,
          signatureReason: null,
          signatureLocation: null,
          signatureContactInfo: null,
          signatureFieldName: null,
          metadata: null,
          extractionError: 'Failed to parse certificate data',
        },
      ];

      jest
        .spyOn(pdfSignatureExtractorService, 'extractSignatures')
        .mockResolvedValue(mockSignatureWithError);

      const params = {
        documentVersionId: version.id,
        storageFileId: storageFile.id,
        organizationId: organization.id,
      };

      const result = await extractExistingSignaturesUseCase.execute(params);

      expect(result).toMatchObject({
        signaturesFound: 1,
        signaturesSaved: 1,
        errors: [],
      });

      // Verify signature with error was saved
      const savedSignatures = await DocumentVersionExistingSignature.findAll({
        where: { documentVersionId: version.id },
      });

      expect(savedSignatures).toHaveLength(1);
      expect(savedSignatures[0].extractionError).toBe(
        'Failed to parse certificate data',
      );
    });

    it('should handle multiple signatures with partial data', async () => {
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

      const { version, storageFile } = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      const mockPdfBuffer = Buffer.from('fake-pdf-content');
      jest.spyOn(getFileUseCase, 'execute').mockResolvedValue(mockPdfBuffer);

      const mockSignatures = [
        {
          signerName: 'Complete Signature',
          signerOrganization: 'Full Corp',
          signingTime: new Date('2024-01-01'),
          certificateIssuer: 'Test CA',
          certificateSerialNumber: '123',
          certificateValidFrom: new Date('2023-01-01'),
          certificateValidTo: new Date('2025-01-01'),
          signatureReason: 'Approval',
          signatureLocation: 'NYC',
          signatureContactInfo: 'test@example.com',
          signatureFieldName: 'Sig1',
          metadata: { test: 'data' },
          extractionError: null,
        },
        {
          signerName: 'Partial Signature',
          signerOrganization: null,
          signingTime: null,
          certificateIssuer: 'Test CA',
          certificateSerialNumber: null,
          certificateValidFrom: null,
          certificateValidTo: null,
          signatureReason: null,
          signatureLocation: null,
          signatureContactInfo: null,
          signatureFieldName: 'Sig2',
          metadata: null,
          extractionError: null,
        },
      ];

      jest
        .spyOn(pdfSignatureExtractorService, 'extractSignatures')
        .mockResolvedValue(mockSignatures);

      const params = {
        documentVersionId: version.id,
        storageFileId: storageFile.id,
        organizationId: organization.id,
      };

      const result = await extractExistingSignaturesUseCase.execute(params);

      expect(result).toMatchObject({
        signaturesFound: 2,
        signaturesSaved: 2,
        errors: [],
      });

      const savedSignatures = await DocumentVersionExistingSignature.findAll({
        where: { documentVersionId: version.id },
      });

      expect(savedSignatures).toHaveLength(2);
      expect(savedSignatures[0].signerName).toBe('Complete Signature');
      expect(savedSignatures[1].signerName).toBe('Partial Signature');
      expect(savedSignatures[1].signerOrganization).toBeNull();
    });
  });

  // Clear mocks after each test
  afterEach(() => {
    jest.clearAllMocks();
  });
});
