import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../tests/mocks/email.mockModule';
import { RequestSigningCodeUseCase } from './request-signing-code.useCase';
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
import { SigningAccessCodeEmailUseCase } from '../../../../email/emails/signingAccessCode.useCase';
import * as crypto from 'crypto';

describe('RequestSigningCodeUseCase', () => {
  let app: TestingModule;
  let requestSigningCodeUseCase: RequestSigningCodeUseCase;
  let sequelize: Sequelize;
  let signatureRequestModel: typeof SignatureRequest;
  let signerModel: typeof SignatureRequestSigner;
  let accessCodeModel: typeof SignatureAccessCode;
  let signingAccessCodeEmailUseCase: SigningAccessCodeEmailUseCase;

  let counter = 0;
  const generateUniqueOrgName = () => `Test Org ${Date.now()}-${counter++}`;
  const generateUniqueEmail = (prefix: string) =>
    `${prefix}-${Date.now()}-${counter++}@test.com`;

  beforeAll(async () => {
    app = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [RequestSigningCodeUseCase],
    }).compile();

    requestSigningCodeUseCase = app.get<RequestSigningCodeUseCase>(
      RequestSigningCodeUseCase,
    );
    sequelize = app.get<Sequelize>(Sequelize);
    signatureRequestModel = sequelize.models
      .SignatureRequest as typeof SignatureRequest;
    signerModel = sequelize.models
      .SignatureRequestSigner as typeof SignatureRequestSigner;
    accessCodeModel = sequelize.models
      .SignatureAccessCode as typeof SignatureAccessCode;
    signingAccessCodeEmailUseCase = app.get<SigningAccessCodeEmailUseCase>(
      SigningAccessCodeEmailUseCase,
    );

    // Mock email service
    jest
      .spyOn(signingAccessCodeEmailUseCase, 'execute')
      .mockResolvedValue(undefined);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Success Cases', () => {
    it('should generate signing code successfully', async () => {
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
        status: SignatureRequestStatus.PENDING,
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
        status: SignerStatus.PENDING,
        accessToken,
        tokenExpiresAt: new Date(Date.now() + 86400000), // 24 hours
      });

      // Execute
      const result = await requestSigningCodeUseCase.execute({
        token: accessToken,
        email: signerEmail,
        ipAddress: '127.0.0.1',
      });

      // Assert
      expect(result.message).toBe('Código de acesso enviado para seu email');
      expect(result.expiresIn).toBe(900);

      // Verify access code was created
      const accessCode = await accessCodeModel.findOne({
        where: { signerId: signer.id, codeType: AccessCodeType.SIGNING },
        order: [['createdAt', 'DESC']],
      });
      expect(accessCode).toBeDefined();
      expect(accessCode?.accessCode).toHaveLength(6);
      expect(accessCode?.usedAt).toBeNull();

      // Verify email was sent
      expect(signingAccessCodeEmailUseCase.execute).toHaveBeenCalledWith({
        to: signerEmail,
        subject: `Código de acesso para assinar ${document.name}`,
        locale: 'pt-BR',
        data: {
          signerName: 'External Signer',
          documentName: document.name,
          accessCode: accessCode?.accessCode,
          expiresInMinutes: 15,
        },
      });
    });

    it("sends the code email in the signer's language, not the request's", async () => {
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
        status: SignatureRequestStatus.PENDING,
        flowType: SignatureFlowType.PARALLEL,
      });
      const accessToken = crypto.randomBytes(32).toString('hex');
      const signerEmail = generateUniqueEmail('signer');
      await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: null,
        email: signerEmail,
        name: 'External Signer',
        isExternal: true,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken,
        tokenExpiresAt: new Date(Date.now() + 86400000),
        language: 'en',
      } as any);
      jest
        .spyOn(signingAccessCodeEmailUseCase, 'execute')
        .mockResolvedValue(undefined);

      await requestSigningCodeUseCase.execute({
        token: accessToken,
        email: signerEmail,
        locale: 'pt-BR',
      });

      expect(signingAccessCodeEmailUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'Access code to sign Test Document',
          locale: 'en',
          data: expect.objectContaining({ expiresInMinutes: 15 }),
        }),
      );
    });
  });

  describe('Validation Cases', () => {
    it('should throw error if token is invalid', async () => {
      await expect(
        requestSigningCodeUseCase.execute({
          token: 'invalid-token',
          email: 'test@test.com',
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.tokenNotFound',
      });
    });

    it('should throw error if email does not match', async () => {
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
        status: SignatureRequestStatus.PENDING,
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
        requestSigningCodeUseCase.execute({
          token: accessToken,
          email: 'wrong@email.com',
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.emailMismatchSigner',
      });
    });

    it('should throw error if document is already signed', async () => {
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
        status: SignatureRequestStatus.PENDING,
        flowType: SignatureFlowType.PARALLEL,
      });

      const accessToken = crypto.randomBytes(32).toString('hex');
      const signerEmail = generateUniqueEmail('signer');
      await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: null,
        email: signerEmail,
        name: 'External Signer',
        isExternal: true,
        order: 0,
        status: SignerStatus.SIGNED, // Already signed
        accessToken,
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      await expect(
        requestSigningCodeUseCase.execute({
          token: accessToken,
          email: signerEmail,
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.alreadySigned',
      });
    });

    it('should throw error if rate limit exceeded', async () => {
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
        status: SignatureRequestStatus.PENDING,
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
        status: SignerStatus.PENDING,
        accessToken,
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      // Create 3 access codes in the last hour
      const now = new Date();
      for (let i = 0; i < 3; i++) {
        await accessCodeModel.create({
          signerId: signer.id,
          accessCode: Math.random().toString().slice(2, 8),
          codeType: AccessCodeType.SIGNING,
          expiresAt: new Date(Date.now() + 3600000),
          // Only one unused code per signer/type (unique partial index):
          // each request invalidates the previous one.
          usedAt: i < 2 ? now : null,
          createdAt: now,
        });
      }

      await expect(
        requestSigningCodeUseCase.execute({
          token: accessToken,
          email: signerEmail,
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.codeRequestLimit',
      });
    });
  });
});
