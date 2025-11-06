import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { ListSignedVersionsUseCase } from './list-signed-versions.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { SignatureRequestStatus } from '../../../../../database/models/signature-request.model';
import { SignerStatus } from '../../../../../database/models/signature-request-signer.model';
import { createSignatureRequest } from '../../../../../../tests/factories/signature-request.factory';
import { createSignatureRequestSigner } from '../../../../../../tests/factories/signature-request-signer.factory';
import { SignedDocumentVersion } from '../../../../../database/models/signed-document-version.model';
import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

describe('ListSignedVersionsUseCase', () => {
  let useCase: ListSignedVersionsUseCase;
  let sequelize: Sequelize;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    useCase = module.get<ListSignedVersionsUseCase>(ListSignedVersionsUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
  });

  afterEach(async () => {
    await sequelize.close();
  });

  describe('Success Cases', () => {
    it('should list signed versions successfully', async () => {
      // Setup
      const organization = await createOrganization();
      const user = await createUser();
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          uploadedBy: user.id,
          key: `documents/${randomUUID()}.pdf`,
          originalFilename: 'Test Document.pdf',
        },
      });
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: user.id,
          name: 'Test Document',
        },
      });
      const documentVersion = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
        },
      });
      const signatureRequest = await createSignatureRequest({
        data: {
          documentId: document.id,
          documentVersionId: documentVersion.id,
          organizationId: organization.id,
          requestedByUserId: user.id,
          status: SignatureRequestStatus.COMPLETED,
        },
      });
      const signer = await createSignatureRequestSigner({
        data: {
          signatureRequestId: signatureRequest.id,
          email: 'test@example.com',
          isExternal: true,
          status: SignerStatus.SIGNED,
        },
      });

      // Create signed document version
      const signedStorageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          uploadedBy: user.id,
          key: `signed-documents/${randomUUID()}.pdf`,
          originalFilename: 'Test Document Signed.pdf',
        },
      });

      const signedVersion = await SignedDocumentVersion.create({
        signatureRequestId: signatureRequest.id,
        documentId: document.id,
        originalVersionId: documentVersion.id,
        storageFileId: signedStorageFile.id,
        documentHash: 'abc123hash',
        visualDocumentHash: 'xyz789visualhash',
        hashAlgorithm: 'sha256',
        signaturesCount: 1,
        metadata: { test: 'metadata' },
      });

      // Execute
      const result = await useCase.execute(organization.id, document.id);

      // Assert
      expect(result).toBeDefined();
      expect(result.data).toBeDefined();
      expect(result.data).toHaveLength(1);
      expect(result.data[0].id).toBe(signedVersion.id);
      expect(result.data[0].signatureRequestId).toBe(signatureRequest.id);
      expect(result.data[0].documentId).toBe(document.id);
      expect(result.data[0].originalVersionId).toBe(documentVersion.id);
      expect(result.data[0].storageFileId).toBe(signedStorageFile.id);
      expect(result.data[0].documentHash).toBe('abc123hash');
      expect(result.data[0].visualDocumentHash).toBe('xyz789visualhash');
      expect(result.data[0].hashAlgorithm).toBe('sha256');
      expect(result.data[0].signaturesCount).toBe(1);
      expect(result.data[0].metadata).toEqual({ test: 'metadata' });
      expect(result.data[0].createdAt).toBeDefined();
    });

    it('should return empty array when document has no signed versions', async () => {
      // Setup
      const organization = await createOrganization();
      const user = await createUser();
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: user.id,
          name: 'Test Document',
        },
      });

      // Execute
      const result = await useCase.execute(organization.id, document.id);

      // Assert
      expect(result).toBeDefined();
      expect(result.data).toBeDefined();
      expect(result.data).toHaveLength(0);
    });

    it('should list multiple signed versions ordered by createdAt DESC', async () => {
      // Setup
      const organization = await createOrganization();
      const user = await createUser();
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          uploadedBy: user.id,
          key: `documents/${randomUUID()}.pdf`,
        },
      });
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: user.id,
          name: 'Test Document',
        },
      });
      const documentVersion = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
        },
      });

      // Create 3 signed versions with different timestamps
      const signedVersions = [];
      for (let i = 0; i < 3; i++) {
        const signatureRequest = await createSignatureRequest({
          data: {
            documentId: document.id,
            documentVersionId: documentVersion.id,
            organizationId: organization.id,
            requestedByUserId: user.id,
            status: SignatureRequestStatus.COMPLETED,
          },
        });

        const signedStorageFile = await createStorageFile({
          data: {
            organizationId: organization.id,
            uploadedBy: user.id,
            key: `signed-documents/${randomUUID()}.pdf`,
          },
        });

        const signedVersion = await SignedDocumentVersion.create({
          signatureRequestId: signatureRequest.id,
          documentId: document.id,
          originalVersionId: documentVersion.id,
          storageFileId: signedStorageFile.id,
          documentHash: `hash${i}`,
          visualDocumentHash: `visualhash${i}`,
          hashAlgorithm: 'sha256',
          signaturesCount: 1,
          createdAt: new Date(Date.now() - (2 - i) * 1000), // Different timestamps
        });

        signedVersions.push(signedVersion);
      }

      // Execute
      const result = await useCase.execute(organization.id, document.id);

      // Assert - should be ordered by createdAt DESC (newest first)
      expect(result.data).toHaveLength(3);
      expect(result.data[0].id).toBe(signedVersions[2].id); // Most recent
      expect(result.data[1].id).toBe(signedVersions[1].id);
      expect(result.data[2].id).toBe(signedVersions[0].id); // Oldest
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException if document does not exist', async () => {
      const organization = await createOrganization();
      const nonExistentId = '00000000-0000-0000-0000-000000000000';

      await expect(
        useCase.execute(organization.id, nonExistentId),
      ).rejects.toThrow(NotFoundException);
      await expect(
        useCase.execute(organization.id, nonExistentId),
      ).rejects.toThrow('Document not found');
    });

    it('should throw NotFoundException if document belongs to different organization', async () => {
      // Setup
      const organization1 = await createOrganization();
      const organization2 = await createOrganization();
      const user = await createUser();
      await createOrganizationMember({
        data: { organizationId: organization1.id, userId: user.id },
      });
      const document = await createDocument({
        data: {
          organizationId: organization1.id,
          createdByUserId: user.id,
          name: 'Test Document',
        },
      });

      // Try to access with different organization
      await expect(
        useCase.execute(organization2.id, document.id),
      ).rejects.toThrow(NotFoundException);
      await expect(
        useCase.execute(organization2.id, document.id),
      ).rejects.toThrow('Document not found');
    });
  });
});
