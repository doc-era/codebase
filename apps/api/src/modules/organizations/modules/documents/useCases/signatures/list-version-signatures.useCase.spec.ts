import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { ListVersionSignaturesUseCase } from './list-version-signatures.useCase';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createDocumentVersionExistingSignature } from '../../../../../../../tests/factories/documentVersionExistingSignature.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';
import { NotFoundException } from '@nestjs/common';

describe('ListVersionSignaturesUseCase', () => {
  let module: TestingModule;
  let listVersionSignaturesUseCase: ListVersionSignaturesUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListVersionSignaturesUseCase],
    }).compile();

    listVersionSignaturesUseCase = module.get<ListVersionSignaturesUseCase>(
      ListVersionSignaturesUseCase,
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
    it('should return empty array when version has no signatures', async () => {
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
        documentVersionId: version.id,
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listVersionSignaturesUseCase.execute(params);

      expect(result).toMatchObject({
        signatures: [],
      });
      expect(result.signatures).toHaveLength(0);
    });

    it('should return single signature when version has one signature', async () => {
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

      const signature = await createDocumentVersionExistingSignature({
        data: {
          documentVersionId: version.id,
          signerName: 'Jane Smith',
          signerOrganization: 'Acme Corp',
          signatureReason: 'Document approval',
          signatureLocation: 'New York',
        },
      });

      const params = {
        documentVersionId: version.id,
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listVersionSignaturesUseCase.execute(params);

      expect(result.signatures).toHaveLength(1);
      expect(result.signatures[0]).toMatchObject({
        id: signature.id,
        signerName: 'Jane Smith',
        signerOrganization: 'Acme Corp',
        signatureReason: 'Document approval',
        signatureLocation: 'New York',
        certificateIssuer: expect.any(String),
        certificateSerialNumber: expect.any(String),
        signatureFieldName: expect.any(String),
        extractionError: null,
      });
    });

    it('should return multiple signatures when version has many signatures', async () => {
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

      // Create signatures with different signing times
      const now = new Date();
      const signature1 = await createDocumentVersionExistingSignature({
        data: {
          documentVersionId: version.id,
          signerName: 'First Signer',
          signingTime: new Date(now.getTime() - 3600000), // 1 hour ago
        },
      });

      const signature2 = await createDocumentVersionExistingSignature({
        data: {
          documentVersionId: version.id,
          signerName: 'Second Signer',
          signingTime: new Date(now.getTime() - 1800000), // 30 minutes ago
        },
      });

      const signature3 = await createDocumentVersionExistingSignature({
        data: {
          documentVersionId: version.id,
          signerName: 'Third Signer',
          signingTime: now, // now
        },
      });

      const params = {
        documentVersionId: version.id,
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listVersionSignaturesUseCase.execute(params);

      expect(result.signatures).toHaveLength(3);

      // Verify signatures are ordered by signing time DESC
      expect(result.signatures[0].signerName).toBe('Third Signer');
      expect(result.signatures[1].signerName).toBe('Second Signer');
      expect(result.signatures[2].signerName).toBe('First Signer');
    });

    it('should handle signatures with null optional fields', async () => {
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

      await createDocumentVersionExistingSignature({
        data: {
          documentVersionId: version.id,
          signerName: null,
          signerOrganization: null,
          signingTime: null,
          signatureReason: null,
          signatureLocation: null,
          signatureContactInfo: null,
          metadata: null,
        },
      });

      const params = {
        documentVersionId: version.id,
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listVersionSignaturesUseCase.execute(params);

      expect(result.signatures).toHaveLength(1);
      expect(result.signatures[0]).toMatchObject({
        signerName: null,
        signerOrganization: null,
        signingTime: null,
        signatureReason: null,
        signatureLocation: null,
        signatureContactInfo: null,
        metadata: null,
      });
    });

    it('should handle signatures with extraction errors', async () => {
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

      const signature = await createDocumentVersionExistingSignature({
        data: {
          documentVersionId: version.id,
          extractionError: 'Failed to parse certificate data',
          signerName: null,
        },
      });

      const params = {
        documentVersionId: version.id,
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listVersionSignaturesUseCase.execute(params);

      expect(result.signatures).toHaveLength(1);
      expect(result.signatures[0]).toMatchObject({
        id: signature.id,
        extractionError: 'Failed to parse certificate data',
        signerName: null,
      });
    });

    it('should order signatures with null signing time last', async () => {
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

      const now = new Date();

      // Create signature with null signing time
      await createDocumentVersionExistingSignature({
        data: {
          documentVersionId: version.id,
          signerName: 'No Time Signer',
          signingTime: null,
        },
      });

      // Create signature with signing time
      await createDocumentVersionExistingSignature({
        data: {
          documentVersionId: version.id,
          signerName: 'Timed Signer',
          signingTime: now,
        },
      });

      const params = {
        documentVersionId: version.id,
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listVersionSignaturesUseCase.execute(params);

      expect(result.signatures).toHaveLength(2);
      // Signature with time should come first (DESC), null should come last (NULLS LAST)
      expect(result.signatures[0].signerName).toBe('Timed Signer');
      expect(result.signatures[1].signerName).toBe('No Time Signer');
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when document not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        documentVersionId: randomUUID(),
        organizationId: organization.id,
        documentId: randomUUID(),
      };

      await expect(
        listVersionSignaturesUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw error when document belongs to different organization', async () => {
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

      const version = await createVersionWithStorage({
        documentId: document.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization1.id,
      });

      const params = {
        documentVersionId: version.id,
        organizationId: organization2.id, // Different organization
        documentId: document.id,
      };

      await expect(
        listVersionSignaturesUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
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
        documentVersionId: version.id,
        organizationId: organization.id,
        documentId: document.id,
      };

      await expect(
        listVersionSignaturesUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
    });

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
        documentVersionId: randomUUID(), // Non-existent version
        organizationId: organization.id,
        documentId: document.id,
      };

      await expect(
        listVersionSignaturesUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw error when version does not belong to document', async () => {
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

      const document1 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document 1',
          createdByUserId: user.id,
        },
      });

      const document2 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document 2',
          createdByUserId: user.id,
        },
      });

      const version = await createVersionWithStorage({
        documentId: document1.id,
        versionNumber: 1,
        uploadedByUserId: user.id,
        organizationId: organization.id,
      });

      const params = {
        documentVersionId: version.id,
        organizationId: organization.id,
        documentId: document2.id, // Different document
      };

      await expect(
        listVersionSignaturesUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw error when version is deleted', async () => {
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

      // Delete the version
      await version.destroy();

      const params = {
        documentVersionId: version.id,
        organizationId: organization.id,
        documentId: document.id,
      };

      await expect(
        listVersionSignaturesUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('Edge Cases', () => {
    it('should handle signature with complete metadata', async () => {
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

      const metadata = {
        algorithm: 'SHA256',
        signatureType: 'PKCS7',
        customField: 'customValue',
      };

      await createDocumentVersionExistingSignature({
        data: {
          documentVersionId: version.id,
          signerName: 'Complete Data Signer',
          signatureReason: 'Contract approval',
          signatureLocation: 'San Francisco',
          signatureContactInfo: 'john@example.com',
          metadata,
        },
      });

      const params = {
        documentVersionId: version.id,
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listVersionSignaturesUseCase.execute(params);

      expect(result.signatures).toHaveLength(1);
      expect(result.signatures[0]).toMatchObject({
        signerName: 'Complete Data Signer',
        signatureReason: 'Contract approval',
        signatureLocation: 'San Francisco',
        signatureContactInfo: 'john@example.com',
        metadata,
      });
    });

    it('should only return signatures for the specified version', async () => {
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

      // Create signature for version 1
      await createDocumentVersionExistingSignature({
        data: {
          documentVersionId: version1.id,
          signerName: 'Version 1 Signer',
        },
      });

      // Create signature for version 2
      await createDocumentVersionExistingSignature({
        data: {
          documentVersionId: version2.id,
          signerName: 'Version 2 Signer',
        },
      });

      const params = {
        documentVersionId: version1.id,
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listVersionSignaturesUseCase.execute(params);

      expect(result.signatures).toHaveLength(1);
      expect(result.signatures[0].signerName).toBe('Version 1 Signer');
    });
  });
});

