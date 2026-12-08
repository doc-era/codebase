import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { ExecuteExternalSignatureUseCase } from './execute-external-signature.useCase';
import { Sequelize } from 'sequelize-typescript';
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
import {
  Signature,
  SignatureAuthMethod,
} from '../../../../../database/models/signature.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MockEventsModule } from '../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../events/events.module';
import * as crypto from 'crypto';
import {
  BiometricVerification,
  BiometricVerificationStatus,
} from '../../../../../database/models/biometric-verification.model';
import SignatureImage, {
  SignatureImageType,
} from '../../../../../database/models/signature-image.model';
import {
  createExternalSigner,
  createSignatureRequestScenario,
} from '../../../../../../tests/helpers/signature-request';

describe('ExecuteExternalSignatureUseCase', () => {
  let module: TestingModule;
  let executeExternalSignatureUseCase: ExecuteExternalSignatureUseCase;
  let sequelize: Sequelize;
  let signatureRequestModel: typeof SignatureRequest;
  let signerModel: typeof SignatureRequestSigner;
  let accessCodeModel: typeof SignatureAccessCode;
  let signatureModel: typeof Signature;
  let biometricVerificationModel: typeof BiometricVerification;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    executeExternalSignatureUseCase =
      module.get<ExecuteExternalSignatureUseCase>(
        ExecuteExternalSignatureUseCase,
      );
    sequelize = module.get<Sequelize>(Sequelize);
    signatureRequestModel = sequelize.models
      .SignatureRequest as typeof SignatureRequest;
    signerModel = sequelize.models
      .SignatureRequestSigner as typeof SignatureRequestSigner;
    accessCodeModel = sequelize.models
      .SignatureAccessCode as typeof SignatureAccessCode;
    signatureModel = sequelize.models.Signature as typeof Signature;
    biometricVerificationModel = sequelize.models
      .BiometricVerification as typeof BiometricVerification;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should execute external signature successfully', async () => {
      // Setup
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

      // Create biometric verification
      const biometricVerification = await biometricVerificationModel.create({
        token: crypto.randomBytes(32).toString('hex'),
        verificationStatus: BiometricVerificationStatus.COMPLETED,
        isMatch: true,
        similarityScore: 98.5,
        confidenceScore: 99.5,
        expiresAt: new Date(Date.now() + 3600000),
        usedAt: new Date(),
        notificationSent: false,
      });

      const accessToken = crypto.randomBytes(32).toString('hex');
      const signer = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: null,
        email: generateUniqueEmail('external'),
        name: 'External Signer',
        isExternal: true,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken,
        tokenExpiresAt: new Date(Date.now() + 86400000),
        biometricVerificationId: biometricVerification.id,
      });

      const sessionToken = crypto.randomBytes(32).toString('hex');
      const accessCode = await accessCodeModel.create({
        signerId: signer.id,
        accessCode: '123456',
        codeType: AccessCodeType.SIGNING,
        expiresAt: new Date(Date.now() + 3600000),
        usedAt: new Date(),
        sessionToken,
        sessionExpiresAt: new Date(Date.now() + 900000),
        sessionUsedAt: null,
      });

      // Execute
      // CPF válido: 111.444.777-35
      const result = await executeExternalSignatureUseCase.execute({
        token: accessToken,
        sessionToken,
        cpf: '11144477735',
        ipAddress: '127.0.0.1',
        userAgent: 'test-agent',
      });

      // Assert
      expect(result.success).toBe(true);
      expect(result.message).toBe('Documento assinado com sucesso');
      expect(result.signatureId).toBeDefined();

      // Verify signature was created
      const signature = await signatureModel.findByPk(result.signatureId);
      expect(signature).toBeDefined();
      expect(signature?.authenticationMethod).toBe(
        SignatureAuthMethod.EXTERNAL_EMAIL_CODE,
      );
      expect(signature?.additionalValidation).toEqual({
        cpf: '11144477735',
        codeType: 'email',
      });

      // Verify signer status was updated
      const updatedSigner = await signerModel.findByPk(signer.id);
      expect(updatedSigner?.status).toBe(SignerStatus.SIGNED);
      expect(updatedSigner?.signedAt).toBeDefined();

      // Verify session token was marked as used
      const updatedAccessCode = await accessCodeModel.findByPk(accessCode.id);
      expect(updatedAccessCode?.sessionUsedAt).toBeDefined();
    });
  });

  describe('Validation Cases', () => {
    it('should throw error if token is invalid', async () => {
      await expect(
        executeExternalSignatureUseCase.execute({
          token: 'invalid-token',
          sessionToken: 'test-session',
          cpf: '12345678901',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw error if session token is invalid', async () => {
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
        email: generateUniqueEmail('external'),
        name: 'External Signer',
        isExternal: true,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken,
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      await expect(
        executeExternalSignatureUseCase.execute({
          token: accessToken,
          sessionToken: 'invalid-session-token',
          cpf: '12345678901',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw error if CPF is invalid', async () => {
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
      const signer = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: null,
        email: generateUniqueEmail('external'),
        name: 'External Signer',
        isExternal: true,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken,
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const sessionToken = crypto.randomBytes(32).toString('hex');
      await accessCodeModel.create({
        signerId: signer.id,
        accessCode: '123456',
        codeType: AccessCodeType.SIGNING,
        expiresAt: new Date(Date.now() + 3600000),
        usedAt: new Date(),
        sessionToken,
        sessionExpiresAt: new Date(Date.now() + 900000),
        sessionUsedAt: null,
      });

      await expect(
        executeExternalSignatureUseCase.execute({
          token: accessToken,
          sessionToken,
          cpf: '11111111111', // Invalid CPF (all same digits)
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw error if biometric verification is missing', async () => {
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
      // Create signer WITHOUT biometric verification
      const signer = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: null,
        email: generateUniqueEmail('external'),
        name: 'External Signer',
        isExternal: true,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken,
        tokenExpiresAt: new Date(Date.now() + 86400000),
        biometricVerificationId: null, // No biometric verification
      });

      const sessionToken = crypto.randomBytes(32).toString('hex');
      await accessCodeModel.create({
        signerId: signer.id,
        accessCode: '123456',
        codeType: AccessCodeType.SIGNING,
        expiresAt: new Date(Date.now() + 3600000),
        usedAt: new Date(),
        sessionToken,
        sessionExpiresAt: new Date(Date.now() + 900000),
        sessionUsedAt: null,
      });

      await expect(
        executeExternalSignatureUseCase.execute({
          token: accessToken,
          sessionToken,
          cpf: '11144477735', // Valid CPF
        }),
      ).rejects.toThrow(BadRequestException);

      // Verify the error message
      try {
        await executeExternalSignatureUseCase.execute({
          token: accessToken,
          sessionToken,
          cpf: '11144477735',
        });
      } catch (error) {
        expect((error as BadRequestException).message).toBe(
          'Validação biométrica obrigatória. Por favor, valide sua identidade antes de assinar.',
        );
      }
    });
  });
  describe('Signature image ownership and completion', () => {
    const VALID_CPF = '11144477735';

    /** External signer that passed biometrics and verified their code. */
    const readySigner = async (signatureRequest: SignatureRequest) => {
      const biometric = await biometricVerificationModel.create({
        token: crypto.randomBytes(32).toString('hex'),
        verificationStatus: BiometricVerificationStatus.COMPLETED,
        isMatch: true,
        expiresAt: new Date(Date.now() + 3600000),
        usedAt: new Date(),
        notificationSent: false,
      });
      const signer = await createExternalSigner(signatureRequest, {
        biometricVerificationId: biometric.id,
      });
      const sessionToken = crypto.randomBytes(32).toString('hex');
      await accessCodeModel.create({
        signerId: signer.id,
        accessCode: '123456',
        codeType: AccessCodeType.SIGNING,
        expiresAt: new Date(Date.now() + 3600000),
        usedAt: new Date(),
        sessionToken,
        sessionExpiresAt: new Date(Date.now() + 900000),
        sessionUsedAt: null,
      });
      return { signer, sessionToken };
    };

    const imageFor = async (signerId: string | null) => {
      const storageFile = await createStorageFile({
        data: { originalFilename: 'signature.png' },
      });
      return SignatureImage.create({
        storageFileId: storageFile.id,
        type: SignatureImageType.DRAW,
        metadata: {},
        signerId,
      });
    };

    it("should reject a signature image created by another signer", async () => {
      const request = await createSignatureRequestScenario();
      const { signer, sessionToken } = await readySigner(request);
      const other = await createExternalSigner(request);
      const othersImage = await imageFor(other.id);

      await expect(
        executeExternalSignatureUseCase.execute({
          token: signer.accessToken!,
          sessionToken,
          cpf: VALID_CPF,
          signatureImageId: othersImage.id,
        }),
      ).rejects.toThrow(NotFoundException);

      const reloaded = await signerModel.findByPk(signer.id);
      expect(reloaded?.status).toBe(SignerStatus.PENDING);
      expect(reloaded?.signatureImageId).toBeNull();
    });

    it('should reject a signature image without an owner', async () => {
      const request = await createSignatureRequestScenario();
      const { signer, sessionToken } = await readySigner(request);
      const unownedImage = await imageFor(null);

      await expect(
        executeExternalSignatureUseCase.execute({
          token: signer.accessToken!,
          sessionToken,
          cpf: VALID_CPF,
          signatureImageId: unownedImage.id,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it("should sign with the signer's own signature image", async () => {
      const request = await createSignatureRequestScenario();
      const { signer, sessionToken } = await readySigner(request);
      const ownImage = await imageFor(signer.id);

      await executeExternalSignatureUseCase.execute({
        token: signer.accessToken!,
        sessionToken,
        cpf: VALID_CPF,
        signatureImageId: ownImage.id,
      });

      const reloaded = await signerModel.findByPk(signer.id);
      expect(reloaded?.status).toBe(SignerStatus.SIGNED);
      expect(reloaded?.signatureImageId).toBe(ownImage.id);
    });

    it('should complete the request when the last two signers sign concurrently', async () => {
      for (let round = 0; round < 3; round++) {
        const request = await createSignatureRequestScenario();
        const first = await readySigner(request);
        const second = await readySigner(request);

        const results = await Promise.all(
          [first, second].map(({ signer, sessionToken }) =>
            executeExternalSignatureUseCase.execute({
              token: signer.accessToken!,
              sessionToken,
              cpf: VALID_CPF,
            }),
          ),
        );

        expect(results.every((r) => r.success)).toBe(true);
        const reloaded = await signatureRequestModel.findByPk(request.id);
        expect(reloaded?.status).toBe(SignatureRequestStatus.COMPLETED);
        expect(reloaded?.completedAt).not.toBeNull();
      }
    });
  });
});
