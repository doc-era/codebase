import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { GetSignatureInfoByTokenUseCase } from './get-signature-info-by-token.useCase';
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
import { randomUUID } from 'node:crypto';

describe('GetSignatureInfoByTokenUseCase', () => {
  let useCase: GetSignatureInfoByTokenUseCase;
  let module: TestingModule;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GetSignatureInfoByTokenUseCase],
    }).compile();

    useCase = module.get<GetSignatureInfoByTokenUseCase>(
      GetSignatureInfoByTokenUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should return signature info successfully', async () => {
      // Setup
      const organization = await createOrganization({
        data: { name: 'Test Organization' },
      });
      const user = await createUser({
        data: { firstName: 'John', lastName: 'Doe' },
      });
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
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24); // 1 day from now
      const signatureRequest = await createSignatureRequest({
        data: {
          documentId: document.id,
          documentVersionId: documentVersion.id,
          organizationId: organization.id,
          requestedByUserId: user.id,
          status: SignatureRequestStatus.PENDING,
          expiresAt,
          message: 'Please sign this document',
        },
      });
      const signer = await createSignatureRequestSigner({
        data: {
          signatureRequestId: signatureRequest.id,
          email: 'test@example.com',
          name: 'Test Signer',
          isExternal: true,
          status: SignerStatus.PENDING,
        },
      });

      // Execute
      const result = await useCase.execute({
        token: signer.accessToken,
      });

      // Assert
      expect(result).toBeDefined();
      expect(result.signerName).toBe('Test Signer');
      expect(result.documentName).toBe('Test Document');
      expect(result.organizationName).toBe('Test Organization');
      expect(result.requesterName).toBe('John Doe');
      expect(result.status).toBe('pending');
      expect(result.expiresAt).toBe(expiresAt.toISOString());
      expect(result.message).toBe('Please sign this document');
    });

    it('should return signature info with null expiresAt and message', async () => {
      // Setup
      const organization = await createOrganization();
      const user = await createUser({
        data: { firstName: 'Jane', lastName: 'Smith' },
      });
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
          status: SignatureRequestStatus.PENDING,
          expiresAt: null,
          message: null,
        },
      });
      const signer = await createSignatureRequestSigner({
        data: {
          signatureRequestId: signatureRequest.id,
          email: 'test@example.com',
          name: 'Test Signer',
          isExternal: true,
          status: SignerStatus.PENDING,
        },
      });

      // Execute
      const result = await useCase.execute({
        token: signer.accessToken,
      });

      // Assert
      expect(result.expiresAt).toBeNull();
      expect(result.message).toBeNull();
      expect(result.requesterName).toBe('Jane Smith');
    });

    it('should return signature info with signed status', async () => {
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
          email: 'test@example.com',
          isExternal: true,
          status: SignerStatus.SIGNED,
        },
      });

      // Execute
      const result = await useCase.execute({
        token: signer.accessToken,
      });

      // Assert
      expect(result.status).toBe('signed');
    });

    it('should return signature info with declined status', async () => {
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
          status: SignatureRequestStatus.PENDING,
        },
      });
      const signer = await createSignatureRequestSigner({
        data: {
          signatureRequestId: signatureRequest.id,
          email: 'test@example.com',
          isExternal: true,
          status: SignerStatus.DECLINED,
        },
      });

      // Execute
      const result = await useCase.execute({
        token: signer.accessToken,
      });

      // Assert
      expect(result.status).toBe('declined');
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException if token is invalid', async () => {
      await expect(
        useCase.execute({
          token: 'invalid-token',
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.signerLinkInvalidOrNotFound',
      });
      await expect(
        useCase.execute({
          token: 'invalid-token',
        }),
      ).rejects.toThrow('Token de assinatura inválido ou não encontrado');
    });

    it('should throw BadRequestException if signer token is expired', async () => {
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
          status: SignatureRequestStatus.PENDING,
        },
      });
      const signer = await createSignatureRequestSigner({
        data: {
          signatureRequestId: signatureRequest.id,
          email: 'test@example.com',
          isExternal: true,
          status: SignerStatus.PENDING,
          tokenExpiresAt: new Date(Date.now() - 1000), // Expired
        },
      });

      await expect(
        useCase.execute({
          token: signer.accessToken,
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.tokenExpired',
      });
      await expect(
        useCase.execute({
          token: signer.accessToken,
        }),
      ).rejects.toThrow('Token de assinatura expirado');
    });

    it('should throw BadRequestException if signature request is expired', async () => {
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
          status: SignatureRequestStatus.PENDING,
          expiresAt: new Date(Date.now() - 1000), // Expired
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
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.requestExpired',
      });
      await expect(
        useCase.execute({
          token: signer.accessToken,
        }),
      ).rejects.toThrow('Solicitação de assinatura expirada');
    });

    it('should throw BadRequestException if signature request is cancelled', async () => {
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
          status: SignatureRequestStatus.CANCELLED,
          cancelledAt: new Date(),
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
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.requestCancelled',
      });
      await expect(
        useCase.execute({
          token: signer.accessToken,
        }),
      ).rejects.toThrow('Solicitação de assinatura cancelada');
    });
  });

  describe('Language', () => {
    const setup = async (
      orgLanguage: 'pt-BR' | 'en',
      signerLanguage: 'pt-BR' | 'en' | null,
    ) => {
      const organization = await createOrganization({
        data: { defaultLanguage: orgLanguage },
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
        data: { organizationId: organization.id, createdByUserId: user.id },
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
          status: SignatureRequestStatus.PENDING,
        },
      });
      return createSignatureRequestSigner({
        data: {
          signatureRequestId: signatureRequest.id,
          isExternal: true,
          status: SignerStatus.PENDING,
          language: signerLanguage,
        },
      });
    };

    it("returns the signer's own language", async () => {
      const signer = await setup('pt-BR', 'en');
      const result = await useCase.execute({ token: signer.accessToken });
      expect(result.language).toBe('en');
    });

    it('falls back to the organization default language', async () => {
      const signer = await setup('en', null);
      const result = await useCase.execute({ token: signer.accessToken });
      expect(result.language).toBe('en');
    });
  });
});
