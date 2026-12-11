import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { RequestDownloadCodeUseCase } from './request-download-code.useCase';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { SignatureRequestStatus } from '../../../../../database/models/signature-request.model';
import { SignerStatus } from '../../../../../database/models/signature-request-signer.model';
import {
  SignatureAccessCode,
  AccessCodeType,
} from '../../../../../database/models/signature-access-code.model';
import { createSignatureRequest } from '../../../../../../tests/factories/signature-request.factory';
import { createSignatureRequestSigner } from '../../../../../../tests/factories/signature-request-signer.factory';
import { createSignatureAccessCode } from '../../../../../../tests/factories/signature-access-code.factory';
import { HttpException, HttpStatus } from '@nestjs/common';
import { DownloadAccessCodeEmailUseCase } from '../../../../email/emails/downloadAccessCode.useCase';
import { randomUUID } from 'node:crypto';

describe('RequestDownloadCodeUseCase', () => {
  let useCase: RequestDownloadCodeUseCase;
  let module: TestingModule;
  let downloadAccessCodeEmailUseCaseMock: DownloadAccessCodeEmailUseCase;

  beforeAll(async () => {
    downloadAccessCodeEmailUseCaseMock = {
      execute: jest.fn(),
    } as any;

    module = await createTestModuleBuilder({
      providers: [RequestDownloadCodeUseCase, DownloadAccessCodeEmailUseCase],
    })
      .overrideProvider(DownloadAccessCodeEmailUseCase)
      .useValue(downloadAccessCodeEmailUseCaseMock)
      .compile();

    useCase = module.get<RequestDownloadCodeUseCase>(
      RequestDownloadCodeUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should request download code successfully and send email', async () => {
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
          name: 'Test Signer',
          isExternal: true,
          status: SignerStatus.SIGNED,
        },
      });

      // Execute
      const result = await useCase.execute({
        token: signer.accessToken,
        email: 'test@example.com',
      });

      // Assert
      expect(result).toBeDefined();
      expect(result.message).toBe('Código de acesso enviado para seu email.');

      // Verify access code was created
      const accessCode = await SignatureAccessCode.findOne({
        where: {
          signerId: signer.id,
          codeType: AccessCodeType.DOWNLOAD,
        },
      });
      expect(accessCode).toBeDefined();
      expect(accessCode.accessCode).toHaveLength(6);
      expect(accessCode.expiresAt.getTime()).toBeGreaterThan(Date.now());
      expect(accessCode.usedAt).toBeNull();
    });

    it("sends the code email in the signer's language", async () => {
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
          email: 'lang@example.com',
          name: 'Test Signer',
          isExternal: true,
          status: SignerStatus.SIGNED,
          language: 'en',
        } as any,
      });
      (downloadAccessCodeEmailUseCaseMock.execute as jest.Mock).mockClear();

      // The request's own language (Accept-Language) is not the signer's
      await useCase.execute({
        token: signer.accessToken,
        email: 'lang@example.com',
        locale: 'pt-BR',
      });

      expect(downloadAccessCodeEmailUseCaseMock.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'lang@example.com',
          subject: 'Download access code - Test Document',
          locale: 'en',
          data: expect.objectContaining({ expiresInMinutes: 10 }),
        }),
      );
    });

    it('should invalidate previous unused download codes for the signer', async () => {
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

      // Create an old unused code
      const oldCode = await createSignatureAccessCode({
        data: {
          signerId: signer.id,
          codeType: AccessCodeType.DOWNLOAD,
          accessCode: '123456',
          expiresAt: new Date(Date.now() + 1000 * 60 * 10),
          usedAt: null,
        },
      });

      // Execute
      await useCase.execute({
        token: signer.accessToken,
        email: 'test@example.com',
      });

      // Assert - old code should be marked as used
      const updatedOldCode = await SignatureAccessCode.findByPk(oldCode.id);
      expect(updatedOldCode.usedAt).toBeInstanceOf(Date);
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException if signer token is invalid', async () => {
      await expect(
        useCase.execute({
          token: 'invalid-token',
          email: 'test@example.com',
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.downloadTokenInvalid',
      });
      await expect(
        useCase.execute({
          token: 'invalid-token',
          email: 'test@example.com',
        }),
      ).rejects.toThrow('Token de download inválido');
    });

    it('should throw BadRequestException if email does not match signer email', async () => {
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

      await expect(
        useCase.execute({
          token: signer.accessToken,
          email: 'wrong@example.com',
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.emailMismatchForDownload',
      });
      await expect(
        useCase.execute({
          token: signer.accessToken,
          email: 'wrong@example.com',
        }),
      ).rejects.toThrow('Email não corresponde ao assinante');
    });

    it('should throw HttpException (TOO_MANY_REQUESTS) if rate limit is exceeded', async () => {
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

      // Create 3 codes within the last hour
      const now = new Date();
      for (let i = 0; i < 3; i++) {
        await createSignatureAccessCode({
          data: {
            signerId: signer.id,
            codeType: AccessCodeType.DOWNLOAD,
            accessCode: `12345${i}`,
            expiresAt: new Date(Date.now() + 1000 * 60 * 10),
            createdAt: now,
            // Only one unused code per signer/type (unique partial index):
            // each request invalidates the previous one.
            usedAt: i < 2 ? now : null,
          },
        });
      }

      await expect(
        useCase.execute({
          token: signer.accessToken,
          email: 'test@example.com',
        }),
      ).rejects.toThrow(HttpException);
      await expect(
        useCase.execute({
          token: signer.accessToken,
          email: 'test@example.com',
        }),
      ).rejects.toHaveProperty('status', HttpStatus.TOO_MANY_REQUESTS);
      await expect(
        useCase.execute({
          token: signer.accessToken,
          email: 'test@example.com',
        }),
      ).rejects.toThrow(
        'Muitas solicitações de código. Tente novamente em uma hora.',
      );
    });

    it('should only count DOWNLOAD type codes for rate limiting', async () => {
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

      // Create 3 SIGNING codes (different type) - should not count for rate limit
      const now = new Date();
      for (let i = 0; i < 3; i++) {
        await createSignatureAccessCode({
          data: {
            signerId: signer.id,
            codeType: AccessCodeType.SIGNING, // Different type
            accessCode: `12345${i}`,
            expiresAt: new Date(Date.now() + 1000 * 60 * 10),
            createdAt: now,
            // Only one unused code per signer/type (unique partial index):
            // each request invalidates the previous one.
            usedAt: i < 2 ? now : null,
          },
        });
      }

      // Should succeed because SIGNING codes don't count for DOWNLOAD rate limit
      const result = await useCase.execute({
        token: signer.accessToken,
        email: 'test@example.com',
      });

      expect(result.message).toBe('Código de acesso enviado para seu email.');
    });
  });
});
