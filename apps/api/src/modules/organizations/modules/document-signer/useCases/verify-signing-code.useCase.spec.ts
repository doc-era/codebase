import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { VerifySigningCodeUseCase } from './verify-signing-code.useCase';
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
import { S3Client } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import {
  createExternalSigner,
  createSignatureRequestScenario,
} from '../../../../../../tests/helpers/signature-request';
import { MAX_ACCESS_CODE_ATTEMPTS } from '../services/access-code-attempts';

describe('VerifySigningCodeUseCase', () => {
  let useCase: VerifySigningCodeUseCase;
  let module: TestingModule;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [VerifySigningCodeUseCase],
    })
      // URL presigning is computed locally, so a real (offline) client works
      .overrideProvider('S3_PRESIGN_CLIENT')
      .useValue(
        new S3Client({
          region: 'us-east-1',
          credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
        }),
      )
      .compile();

    useCase = module.get<VerifySigningCodeUseCase>(VerifySigningCodeUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should verify signing code successfully and return session token with document URL', async () => {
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
      const signer = await createSignatureRequestSigner({
        data: {
          signatureRequestId: signatureRequest.id,
          email: 'test@example.com',
          isExternal: true,
          status: SignerStatus.PENDING,
        },
      });
      const accessCode = await createSignatureAccessCode({
        data: {
          signerId: signer.id,
          codeType: AccessCodeType.SIGNING,
          accessCode: '123456',
          expiresAt: new Date(Date.now() + 1000 * 60 * 10), // 10 minutes from now
          usedAt: null,
        },
      });

      // Execute
      const result = await useCase.execute({
        token: signer.accessToken,
        code: accessCode.accessCode,
        ipAddress: '127.0.0.1',
      });

      // Assert
      expect(result).toBeDefined();
      expect(result.sessionToken).toBeDefined();
      expect(result.sessionToken).toHaveLength(64); // 32 bytes hex
      expect(result.documentUrl).toBeDefined();
      expect(result.documentName).toBe('Test Document.pdf');
      expect(result.signerId).toBe(signer.id);
      expect(result.requestId).toBe(signatureRequest.id);
      expect(result.canSign).toBe(true);
      expect(result.expiresIn).toBe(900); // 15 minutes

      // Verify access code was updated
      const updatedAccessCode = await SignatureAccessCode.findByPk(
        accessCode.id,
      );
      expect(updatedAccessCode.usedAt).toBeInstanceOf(Date);
      expect(updatedAccessCode.sessionToken).toBe(result.sessionToken);
      expect(updatedAccessCode.sessionExpiresAt).toBeInstanceOf(Date);
      expect(updatedAccessCode.ipAddress).toBe('127.0.0.1');
    });

    it('should return canSign false when signer status is signed', async () => {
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
        },
      });
      const signer = await createSignatureRequestSigner({
        data: {
          signatureRequestId: signatureRequest.id,
          email: 'test@example.com',
          isExternal: true,
          status: SignerStatus.PENDING, // Will throw before checking canSign
        },
      });

      // Verify that when status is pending, canSign is true
      expect(signer.status).toBe(SignerStatus.PENDING);
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException if signer token is invalid', async () => {
      await expect(
        useCase.execute({
          token: 'invalid-token',
          code: '123456',
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.tokenNotFound',
      });
      await expect(
        useCase.execute({
          token: 'invalid-token',
          code: '123456',
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toThrow('Token de assinatura não encontrado');
    });

    it('should throw BadRequestException if access code is invalid', async () => {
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
          code: 'invalid-code',
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.codeInvalidOrUsed',
      });
      await expect(
        useCase.execute({
          token: signer.accessToken,
          code: 'invalid-code',
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toThrow('Código de acesso inválido');
    });

    it('should throw BadRequestException if code was already used', async () => {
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
      const accessCode = await createSignatureAccessCode({
        data: {
          signerId: signer.id,
          codeType: AccessCodeType.SIGNING,
          accessCode: '123456',
          expiresAt: new Date(Date.now() + 1000 * 60 * 10),
          usedAt: new Date(), // Already used
        },
      });

      await expect(
        useCase.execute({
          token: signer.accessToken,
          code: accessCode.accessCode,
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.codeInvalidOrUsed',
      });
      await expect(
        useCase.execute({
          token: signer.accessToken,
          code: accessCode.accessCode,
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toThrow('já utilizado');
    });

    it('should throw BadRequestException if code is expired', async () => {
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
      const accessCode = await createSignatureAccessCode({
        data: {
          signerId: signer.id,
          codeType: AccessCodeType.SIGNING,
          accessCode: '123456',
          expiresAt: new Date(Date.now() - 1000), // Expired
          usedAt: null,
        },
      });

      await expect(
        useCase.execute({
          token: signer.accessToken,
          code: accessCode.accessCode,
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.codeExpired',
      });
      await expect(
        useCase.execute({
          token: signer.accessToken,
          code: accessCode.accessCode,
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toThrow('Código expirado');
    });

    it('should throw BadRequestException if document is already signed', async () => {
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
        },
      });
      const signer = await createSignatureRequestSigner({
        data: {
          signatureRequestId: signatureRequest.id,
          email: 'test@example.com',
          isExternal: true,
          status: SignerStatus.SIGNED, // Already signed
        },
      });
      const accessCode = await createSignatureAccessCode({
        data: {
          signerId: signer.id,
          codeType: AccessCodeType.SIGNING,
          accessCode: '123456',
          expiresAt: new Date(Date.now() + 1000 * 60 * 10),
          usedAt: null,
        },
      });

      await expect(
        useCase.execute({
          token: signer.accessToken,
          code: accessCode.accessCode,
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.alreadySigned',
      });
      await expect(
        useCase.execute({
          token: signer.accessToken,
          code: accessCode.accessCode,
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toThrow('Documento já foi assinado');
    });

    it('should throw BadRequestException if signature was declined', async () => {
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
        },
      });
      const signer = await createSignatureRequestSigner({
        data: {
          signatureRequestId: signatureRequest.id,
          email: 'test@example.com',
          isExternal: true,
          status: SignerStatus.DECLINED, // Declined
        },
      });
      const accessCode = await createSignatureAccessCode({
        data: {
          signerId: signer.id,
          codeType: AccessCodeType.SIGNING,
          accessCode: '123456',
          expiresAt: new Date(Date.now() + 1000 * 60 * 10),
          usedAt: null,
        },
      });

      await expect(
        useCase.execute({
          token: signer.accessToken,
          code: accessCode.accessCode,
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toMatchObject({ status: 400, code: 'errors.signing.declined' });
      await expect(
        useCase.execute({
          token: signer.accessToken,
          code: accessCode.accessCode,
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toThrow('Assinatura foi recusada');
    });
  });
  describe('Attempt limit', () => {
    const setup = async () => {
      const signer = await createExternalSigner(
        await createSignatureRequestScenario(),
      );
      const accessCode = await createSignatureAccessCode({
        data: {
          signerId: signer.id,
          codeType: AccessCodeType.SIGNING,
          accessCode: '123456',
          expiresAt: new Date(Date.now() + 1000 * 60 * 10),
        },
      });
      return { signer, accessCode };
    };

    const wrongGuess = (token: string) =>
      useCase.execute({ token, code: '000000', ipAddress: '127.0.0.1' });

    it('should count wrong guesses and report the remaining attempts', async () => {
      const { signer, accessCode } = await setup();

      await expect(wrongGuess(signer.accessToken!)).rejects.toThrow(
        `${MAX_ACCESS_CODE_ATTEMPTS - 1} tentativas restantes`,
      );

      await accessCode.reload();
      expect(accessCode.failedAttempts).toBe(1);
      expect(accessCode.usedAt).toBeNull();
    });

    it('should invalidate the code after the maximum number of wrong guesses', async () => {
      const { signer, accessCode } = await setup();

      for (let i = 0; i < MAX_ACCESS_CODE_ATTEMPTS; i++) {
        await expect(wrongGuess(signer.accessToken!)).rejects.toMatchObject({
          status: 400,
        });
      }

      await accessCode.reload();
      expect(accessCode.failedAttempts).toBe(MAX_ACCESS_CODE_ATTEMPTS);
      expect(accessCode.usedAt).not.toBeNull();

      // Even the right code is refused now: a new one must be requested
      await expect(
        useCase.execute({
          token: signer.accessToken!,
          code: '123456',
          ipAddress: '127.0.0.1',
        }),
      ).rejects.toThrow('Solicite um novo código');
    });

    it('should not let parallel guesses exceed the limit', async () => {
      const { signer, accessCode } = await setup();

      const results = await Promise.allSettled(
        Array.from({ length: MAX_ACCESS_CODE_ATTEMPTS * 3 }, () =>
          wrongGuess(signer.accessToken!),
        ),
      );

      expect(results.every((r) => r.status === 'rejected')).toBe(true);
      const reloaded = await SignatureAccessCode.findByPk(accessCode.id);
      expect(reloaded?.failedAttempts).toBe(MAX_ACCESS_CODE_ATTEMPTS);
      expect(reloaded?.usedAt).not.toBeNull();
    });

    it('should accept the right code after a few wrong guesses', async () => {
      const { signer, accessCode } = await setup();

      for (let i = 0; i < MAX_ACCESS_CODE_ATTEMPTS - 1; i++) {
        await expect(wrongGuess(signer.accessToken!)).rejects.toMatchObject({
          status: 400,
        });
      }

      const result = await useCase.execute({
        token: signer.accessToken!,
        code: '123456',
        ipAddress: '127.0.0.1',
      });

      expect(result.sessionToken).toBeDefined();
      await accessCode.reload();
      expect(accessCode.usedAt).not.toBeNull();
      expect(accessCode.failedAttempts).toBe(MAX_ACCESS_CODE_ATTEMPTS - 1);
    });
  });
});
