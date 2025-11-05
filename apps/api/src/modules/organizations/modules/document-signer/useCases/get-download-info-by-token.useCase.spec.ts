import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { GetDownloadInfoByTokenUseCase } from './get-download-info-by-token.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { SignatureRequestStatus } from '../../../../../database/models/signature-request.model';
import { SignerStatus } from '../../../../../database/models/signature-request-signer.model';
import { createSignatureRequest } from '../../../../../../tests/factories/signature-request.factory';
import { createSignatureRequestSigner } from '../../../../../../tests/factories/signature-request-signer.factory';
import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

describe('GetDownloadInfoByTokenUseCase', () => {
  let useCase: GetDownloadInfoByTokenUseCase;
  let sequelize: Sequelize;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    useCase = module.get<GetDownloadInfoByTokenUseCase>(
      GetDownloadInfoByTokenUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
  });

  afterEach(async () => {
    await sequelize.close();
  });

  describe('Success Cases', () => {
    it('should return download info successfully', async () => {
      // Setup
      const organization = await createOrganization({
        data: { name: 'Test Organization' },
      });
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
          name: 'Test Signer',
          isExternal: true,
          status: SignerStatus.SIGNED,
        },
      });

      // Execute
      const result = await useCase.execute({
        token: signer.accessToken,
      });

      // Assert
      expect(result).toBeDefined();
      expect(result.documentName).toBe('Test Document');
      expect(result.organizationName).toBe('Test Organization');
      expect(result.signerName).toBe('Test Signer');
      expect(result.signerEmail).toBe('test@example.com');
    });

    it('should return download info for completed signature request', async () => {
      // Setup
      const organization = await createOrganization({
        data: { name: 'Acme Corp' },
      });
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
          name: 'Contract Agreement',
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
          email: 'john.doe@example.com',
          name: 'John Doe',
          isExternal: true,
          status: SignerStatus.SIGNED,
        },
      });

      // Execute
      const result = await useCase.execute({
        token: signer.accessToken,
      });

      // Assert
      expect(result.documentName).toBe('Contract Agreement');
      expect(result.organizationName).toBe('Acme Corp');
      expect(result.signerName).toBe('John Doe');
      expect(result.signerEmail).toBe('john.doe@example.com');
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException if token is invalid', async () => {
      await expect(
        useCase.execute({
          token: 'invalid-token',
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        useCase.execute({
          token: 'invalid-token',
        }),
      ).rejects.toThrow('Token de download inválido');
    });

    it('should throw NotFoundException if signer is not external', async () => {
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
          email: 'internal@example.com',
          isExternal: false, // Internal signer
          status: SignerStatus.SIGNED,
        },
      });

      await expect(
        useCase.execute({
          token: signer.accessToken,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        useCase.execute({
          token: signer.accessToken,
        }),
      ).rejects.toThrow('Token de download inválido');
    });

    it('should throw NotFoundException if signature request is not completed', async () => {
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
      const signatureRequest = await createSignatureRequest({
        data: {
          documentId: document.id,
          documentVersionId: documentVersion.id,
          organizationId: organization.id,
          requestedByUserId: user.id,
          status: SignatureRequestStatus.PENDING, // Not completed
        },
      });
      const signer = await createSignatureRequestSigner({
        data: {
          signatureRequestId: signatureRequest.id,
          email: 'test@example.com',
          isExternal: true,
          status: SignerStatus.PENDING,
        },
      });

      await expect(
        useCase.execute({
          token: signer.accessToken,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        useCase.execute({
          token: signer.accessToken,
        }),
      ).rejects.toThrow('Token de download inválido');
    });

    it('should throw NotFoundException if signature request is cancelled', async () => {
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
      const signatureRequest = await createSignatureRequest({
        data: {
          documentId: document.id,
          documentVersionId: documentVersion.id,
          organizationId: organization.id,
          requestedByUserId: user.id,
          status: SignatureRequestStatus.CANCELLED, // Cancelled
        },
      });
      const signer = await createSignatureRequestSigner({
        data: {
          signatureRequestId: signatureRequest.id,
          email: 'test@example.com',
          isExternal: true,
          status: SignerStatus.PENDING,
        },
      });

      await expect(
        useCase.execute({
          token: signer.accessToken,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        useCase.execute({
          token: signer.accessToken,
        }),
      ).rejects.toThrow('Token de download inválido');
    });
  });
});
