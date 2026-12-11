import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { VerifyDownloadCodeUseCase } from './verify-download-code.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import {
  SignatureRequest,
  SignatureRequestStatus,
  SignatureFlowType,
} from '../../../../../database/models/signature-request.model';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../../../database/models/signature-request-signer.model';
import {
  SignatureAccessCode,
  AccessCodeType,
} from '../../../../../database/models/signature-access-code.model';
import * as crypto from 'crypto';
import {
  createExternalSigner,
  createSignatureRequestScenario,
} from '../../../../../../tests/helpers/signature-request';
import { MAX_ACCESS_CODE_ATTEMPTS } from '../services/access-code-attempts';

describe('VerifyDownloadCodeUseCase', () => {
  let app: TestingModule;
  let verifyDownloadCodeUseCase: VerifyDownloadCodeUseCase;
  let sequelize: Sequelize;
  let signatureRequestModel: typeof SignatureRequest;
  let signerModel: typeof SignatureRequestSigner;
  let accessCodeModel: typeof SignatureAccessCode;

  let counter = 0;
  const generateUniqueOrgName = () => `Test Org ${Date.now()}-${counter++}`;
  const generateUniqueEmail = (prefix: string) =>
    `${prefix}-${Date.now()}-${counter++}@test.com`;

  beforeAll(async () => {
    app = await createTestModuleBuilder({
      providers: [VerifyDownloadCodeUseCase],
    }).compile();

    verifyDownloadCodeUseCase = app.get<VerifyDownloadCodeUseCase>(
      VerifyDownloadCodeUseCase,
    );
    sequelize = app.get<Sequelize>(Sequelize);
    signatureRequestModel = sequelize.models
      .SignatureRequest as typeof SignatureRequest;
    signerModel = sequelize.models
      .SignatureRequestSigner as typeof SignatureRequestSigner;
    accessCodeModel = sequelize.models
      .SignatureAccessCode as typeof SignatureAccessCode;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Success Cases', () => {
    it('should verify download code successfully and generate session token', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      const storageFile = await createStorageFile({
        data: { originalFilename: 'test.pdf' },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: requester.id,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          versionNumber: 1,
          storageFileId: storageFile.id,
          uploadedByUserId: requester.id,
        },
      });

      const signatureRequest = await signatureRequestModel.create({
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: version.id,
        requestedByUserId: requester.id,
        status: SignatureRequestStatus.COMPLETED, // Must be completed for download
        flowType: SignatureFlowType.PARALLEL,
      });

      const accessToken = crypto.randomBytes(32).toString('hex');
      const signerEmail = generateUniqueEmail('signer');
      const signer = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: null,
        email: signerEmail,
        name: 'External Signer',
        isExternal: true,
        order: 0,
        status: SignerStatus.SIGNED, // Must be signed
        accessToken,
        tokenExpiresAt: new Date(Date.now() + 86400000), // 24 hours
        signedAt: new Date(),
      });

      // Create download access code
      const downloadCode = '123456';
      await accessCodeModel.create({
        signerId: signer.id,
        accessCode: downloadCode,
        codeType: AccessCodeType.DOWNLOAD,
        expiresAt: new Date(Date.now() + 3600000), // 1 hour
        usedAt: null,
        createdAt: new Date(),
      });

      // Execute
      const result = await verifyDownloadCodeUseCase.execute({
        token: accessToken,
        code: downloadCode,
      });

      // Assert
      expect(result.message).toBe('Código verificado com sucesso.');
      expect(result.sessionToken).toBeDefined();
      expect(result.sessionToken).toHaveLength(64); // crypto.randomBytes(32).toString('hex')

      // Verify session token was created
      const sessionAccessCode = await accessCodeModel.findOne({
        where: {
          signerId: signer.id,
          codeType: AccessCodeType.DOWNLOAD_SESSION,
          accessCode: result.sessionToken,
        },
      });
      expect(sessionAccessCode).toBeDefined();
      expect(sessionAccessCode?.usedAt).toBeNull();

      // Verify download code was marked as used
      const usedDownloadCode = await accessCodeModel.findOne({
        where: {
          signerId: signer.id,
          codeType: AccessCodeType.DOWNLOAD,
          accessCode: downloadCode,
        },
      });
      expect(usedDownloadCode?.usedAt).toBeDefined();
    });
  });

  describe('Validation Cases', () => {
    it('should throw error if token is invalid', async () => {
      await expect(
        verifyDownloadCodeUseCase.execute({
          token: 'invalid-token',
          code: '123456',
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.downloadTokenInvalidOrExpired',
      });
    });

    it('should throw error if code is invalid', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      const storageFile = await createStorageFile({
        data: { originalFilename: 'test.pdf' },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: requester.id,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          versionNumber: 1,
          storageFileId: storageFile.id,
          uploadedByUserId: requester.id,
        },
      });

      const signatureRequest = await signatureRequestModel.create({
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: version.id,
        requestedByUserId: requester.id,
        status: SignatureRequestStatus.COMPLETED,
        flowType: SignatureFlowType.PARALLEL,
      });

      const accessToken = crypto.randomBytes(32).toString('hex');
      await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: null,
        email: generateUniqueEmail('signer'),
        name: 'External Signer',
        isExternal: true,
        order: 0,
        status: SignerStatus.SIGNED,
        accessToken,
        tokenExpiresAt: new Date(Date.now() + 86400000),
        signedAt: new Date(),
      });

      await expect(
        verifyDownloadCodeUseCase.execute({
          token: accessToken,
          code: 'invalid-code',
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.codeInvalidOrExpired',
      });
    });

    it('should throw error if signature request is not completed', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      const storageFile = await createStorageFile({
        data: { originalFilename: 'test.pdf' },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: requester.id,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          versionNumber: 1,
          storageFileId: storageFile.id,
          uploadedByUserId: requester.id,
        },
      });

      const signatureRequest = await signatureRequestModel.create({
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: version.id,
        requestedByUserId: requester.id,
        status: SignatureRequestStatus.PENDING, // Not completed
        flowType: SignatureFlowType.PARALLEL,
      });

      const accessToken = crypto.randomBytes(32).toString('hex');
      await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: null,
        email: generateUniqueEmail('signer'),
        name: 'External Signer',
        isExternal: true,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken,
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      await expect(
        verifyDownloadCodeUseCase.execute({
          token: accessToken,
          code: '123456',
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.downloadTokenInvalidOrExpired',
      });
    });
  });
  describe('Attempt limit', () => {
    it('should invalidate the download code after the maximum number of wrong guesses', async () => {
      const request = await createSignatureRequestScenario({
        request: { status: SignatureRequestStatus.COMPLETED },
      });
      const signer = await createExternalSigner(request, {
        status: SignerStatus.SIGNED,
        signedAt: new Date(),
      });
      const accessCode = await accessCodeModel.create({
        signerId: signer.id,
        accessCode: '123456',
        codeType: AccessCodeType.DOWNLOAD,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        usedAt: null,
      });

      for (let i = 0; i < MAX_ACCESS_CODE_ATTEMPTS; i++) {
        await expect(
          verifyDownloadCodeUseCase.execute({
            token: signer.accessToken!,
            code: '000000',
          }),
        ).rejects.toMatchObject({ status: 400 });
      }

      // The counter survived the transaction rollbacks and burned the code
      await accessCode.reload();
      expect(accessCode.failedAttempts).toBe(MAX_ACCESS_CODE_ATTEMPTS);
      expect(accessCode.usedAt).not.toBeNull();

      await expect(
        verifyDownloadCodeUseCase.execute({
          token: signer.accessToken!,
          code: '123456',
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.codeInvalidOrExpired',
      });
    });
  });
});
