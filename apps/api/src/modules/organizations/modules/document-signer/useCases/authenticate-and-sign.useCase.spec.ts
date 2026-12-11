import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { DocumentSignedPublisher } from '../events/documentSigned.publisher';
import { SignatureRequestCompletedPublisher } from '../events/signatureRequestCompleted.publisher';
import { GetDecryptedCertificateUseCase } from '../../../../users/modules/certificates/useCases/get-decrypted-certificate.useCase';
import { AuthenticateAndSignUseCase } from './authenticate-and-sign.useCase';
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
import { Signature } from '../../../../../database/models/signature.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import * as bcrypt from 'bcrypt';

describe('AuthenticateAndSignUseCase', () => {
  let module: TestingModule;
  let authenticateAndSignUseCase: AuthenticateAndSignUseCase;
  let sequelize: Sequelize;
  let signatureRequestModel: typeof SignatureRequest;
  let signerModel: typeof SignatureRequestSigner;
  let signatureModel: typeof Signature;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        AuthenticateAndSignUseCase,
        DocumentSignedPublisher,
        SignatureRequestCompletedPublisher,
        GetDecryptedCertificateUseCase,
      ],
    }).compile();

    authenticateAndSignUseCase = module.get<AuthenticateAndSignUseCase>(
      AuthenticateAndSignUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    signatureRequestModel = sequelize.models
      .SignatureRequest as typeof SignatureRequest;
    signerModel = sequelize.models
      .SignatureRequestSigner as typeof SignatureRequestSigner;
    signatureModel = sequelize.models.Signature as typeof Signature;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases - Parallel Flow', () => {
    it('should sign document in parallel flow', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const password = 'TestPassword123';
      const hashedPassword = await bcrypt.hash(password, 10);

      const signer1 = await createUser({
        data: {
          email: generateUniqueEmail('signer1'),
          password: hashedPassword,
        },
      });

      const signer2 = await createUser({
        data: {
          email: generateUniqueEmail('signer2'),
          password: hashedPassword,
        },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer1.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer2.id },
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
        message: 'Please sign',
      });

      const signer1Record = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer1.id,
        email: signer1.email,
        name: `${signer1.firstName} ${signer1.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken: 'test-token-1',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      // Add a second signer that hasn't signed yet
      await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer2.id,
        email: signer2.email,
        name: `${signer2.firstName} ${signer2.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken: 'test-token-2',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const params = {
        signatureRequestId: signatureRequest.id,
        signerId: signer1Record.id,
        email: signer1.email,
        password,
        ipAddress: '192.168.1.1',
        userAgent: 'Test Agent',
      };

      const result = await authenticateAndSignUseCase.execute(params);

      expect(result.signature.id).toBeDefined();
      expect(result.signature.signerId).toBe(signer1Record.id);
      expect(result.signature.authenticationMethod).toBe('email_password');
      expect(result.signatureRequest.status).toBe(
        SignatureRequestStatus.IN_PROGRESS,
      );

      const dbSignature = await signatureModel.findByPk(result.signature.id);
      expect(dbSignature).toBeDefined();
      expect(dbSignature?.ipAddress).toBe('192.168.1.1');
      expect(dbSignature?.userAgent).toBe('Test Agent');

      const updatedSigner = await signerModel.findByPk(signer1Record.id);
      expect(updatedSigner?.status).toBe(SignerStatus.SIGNED);
      expect(updatedSigner?.signedAt).toBeDefined();
    });

    it('should mark request as completed when all signers sign in parallel', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const password = 'TestPassword123';
      const hashedPassword = await bcrypt.hash(password, 10);

      const signer1 = await createUser({
        data: {
          email: generateUniqueEmail('signer1'),
          password: hashedPassword,
        },
      });

      const signer2 = await createUser({
        data: {
          email: generateUniqueEmail('signer2'),
          password: hashedPassword,
        },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer1.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer2.id },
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
        message: 'Please sign',
      });

      const signer1Record = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer1.id,
        email: signer1.email,
        name: `${signer1.firstName} ${signer1.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken: 'test-token-1',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const signer2Record = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer2.id,
        email: signer2.email,
        name: `${signer2.firstName} ${signer2.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken: 'test-token-2',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      // First signer signs
      await authenticateAndSignUseCase.execute({
        signatureRequestId: signatureRequest.id,
        signerId: signer1Record.id,
        email: signer1.email,
        password,
      });

      // Second signer signs
      const result = await authenticateAndSignUseCase.execute({
        signatureRequestId: signatureRequest.id,
        signerId: signer2Record.id,
        email: signer2.email,
        password,
      });

      expect(result.signatureRequest.status).toBe(
        SignatureRequestStatus.COMPLETED,
      );
      expect(result.signatureRequest.completedAt).toBeDefined();

      const updatedRequest = await signatureRequestModel.findByPk(
        signatureRequest.id,
      );
      expect(updatedRequest?.status).toBe(SignatureRequestStatus.COMPLETED);
      expect(updatedRequest?.completedAt).toBeDefined();
    });
  });

  describe('Success Cases - Sequential Flow', () => {
    it('should allow first signer to sign in sequential flow', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const password = 'TestPassword123';
      const hashedPassword = await bcrypt.hash(password, 10);

      const signer1 = await createUser({
        data: {
          email: generateUniqueEmail('signer1'),
          password: hashedPassword,
        },
      });

      const signer2 = await createUser({
        data: {
          email: generateUniqueEmail('signer2'),
          password: hashedPassword,
        },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer1.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer2.id },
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
        flowType: SignatureFlowType.SEQUENTIAL,
        message: 'Please sign',
      });

      const signer1Record = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer1.id,
        email: signer1.email,
        name: `${signer1.firstName} ${signer1.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken: 'test-token-1',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer2.id,
        email: signer2.email,
        name: `${signer2.firstName} ${signer2.lastName}`,
        isExternal: false,
        order: 1,
        status: SignerStatus.PENDING,
        accessToken: 'test-token-2',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const result = await authenticateAndSignUseCase.execute({
        signatureRequestId: signatureRequest.id,
        signerId: signer1Record.id,
        email: signer1.email,
        password,
      });

      expect(result.signature.id).toBeDefined();
      expect(result.signatureRequest.status).toBe(
        SignatureRequestStatus.IN_PROGRESS,
      );
    });

    it('should complete request when all sequential signers sign', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const password = 'TestPassword123';
      const hashedPassword = await bcrypt.hash(password, 10);

      const signer1 = await createUser({
        data: {
          email: generateUniqueEmail('signer1'),
          password: hashedPassword,
        },
      });

      const signer2 = await createUser({
        data: {
          email: generateUniqueEmail('signer2'),
          password: hashedPassword,
        },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer1.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer2.id },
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
        flowType: SignatureFlowType.SEQUENTIAL,
        message: 'Please sign',
      });

      const signer1Record = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer1.id,
        email: signer1.email,
        name: `${signer1.firstName} ${signer1.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken: 'test-token-1',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const signer2Record = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer2.id,
        email: signer2.email,
        name: `${signer2.firstName} ${signer2.lastName}`,
        isExternal: false,
        order: 1,
        status: SignerStatus.PENDING,
        accessToken: 'test-token-2',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      // First signer signs
      await authenticateAndSignUseCase.execute({
        signatureRequestId: signatureRequest.id,
        signerId: signer1Record.id,
        email: signer1.email,
        password,
      });

      // Second signer signs
      const result = await authenticateAndSignUseCase.execute({
        signatureRequestId: signatureRequest.id,
        signerId: signer2Record.id,
        email: signer2.email,
        password,
      });

      expect(result.signatureRequest.status).toBe(
        SignatureRequestStatus.COMPLETED,
      );
      expect(result.signatureRequest.completedAt).toBeDefined();
    });
  });

  describe('Validation Cases', () => {
    it('should throw error if signature request not found', async () => {
      const params = {
        signatureRequestId: '00000000-0000-0000-0000-000000000000',
        signerId: '00000000-0000-0000-0000-000000000000',
        email: 'test@example.com',
        password: 'password',
      };

      await expect(
        authenticateAndSignUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.requestNotFound',
      });
    });

    it('should throw error if signer not found', async () => {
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
        message: 'Please sign',
      });

      const params = {
        signatureRequestId: signatureRequest.id,
        signerId: '00000000-0000-0000-0000-000000000000',
        email: 'test@example.com',
        password: 'password',
      };

      await expect(
        authenticateAndSignUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.declineSignerNotFound',
      });
    });

    it('should throw error if email does not match signer', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const signer = await createUser({
        data: { email: generateUniqueEmail('signer') },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer.id },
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
        message: 'Please sign',
      });

      const signerRecord = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer.id,
        email: signer.email,
        name: `${signer.firstName} ${signer.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken: 'test-token',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const params = {
        signatureRequestId: signatureRequest.id,
        signerId: signerRecord.id,
        email: 'wrong@example.com',
        password: 'password',
      };

      await expect(
        authenticateAndSignUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.emailMismatchSigner',
      });
    });

    it('should throw error if password is incorrect', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const password = 'TestPassword123';
      const hashedPassword = await bcrypt.hash(password, 10);

      const signer = await createUser({
        data: {
          email: generateUniqueEmail('signer'),
          password: hashedPassword,
        },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer.id },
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
        message: 'Please sign',
      });

      const signerRecord = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer.id,
        email: signer.email,
        name: `${signer.firstName} ${signer.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken: 'test-token',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const params = {
        signatureRequestId: signatureRequest.id,
        signerId: signerRecord.id,
        email: signer.email,
        password: 'WrongPassword',
      };

      await expect(
        authenticateAndSignUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.invalidPassword',
      });
    });

    it('should throw error if already signed', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const password = 'TestPassword123';
      const hashedPassword = await bcrypt.hash(password, 10);

      const signer = await createUser({
        data: {
          email: generateUniqueEmail('signer'),
          password: hashedPassword,
        },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer.id },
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
        message: 'Please sign',
      });

      const signerRecord = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer.id,
        email: signer.email,
        name: `${signer.firstName} ${signer.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.SIGNED, // Already signed
        signedAt: new Date(),
        accessToken: 'test-token',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const params = {
        signatureRequestId: signatureRequest.id,
        signerId: signerRecord.id,
        email: signer.email,
        password,
      };

      await expect(
        authenticateAndSignUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.declineAlreadySigned',
      });
    });

    it('should throw error if request is already completed', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const signer = await createUser({
        data: { email: generateUniqueEmail('signer') },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer.id },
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
        status: SignatureRequestStatus.COMPLETED, // Already completed
        flowType: SignatureFlowType.PARALLEL,
        message: 'Please sign',
        completedAt: new Date(),
      });

      const signerRecord = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer.id,
        email: signer.email,
        name: `${signer.firstName} ${signer.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken: 'test-token',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const params = {
        signatureRequestId: signatureRequest.id,
        signerId: signerRecord.id,
        email: signer.email,
        password: 'password',
      };

      await expect(
        authenticateAndSignUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.requestCompleted',
      });
    });

    it('should throw error if not signers turn in sequential flow', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const password = 'TestPassword123';
      const hashedPassword = await bcrypt.hash(password, 10);

      const signer1 = await createUser({
        data: {
          email: generateUniqueEmail('signer1'),
          password: hashedPassword,
        },
      });

      const signer2 = await createUser({
        data: {
          email: generateUniqueEmail('signer2'),
          password: hashedPassword,
        },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer1.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer2.id },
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
        flowType: SignatureFlowType.SEQUENTIAL,
        message: 'Please sign',
      });

      await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer1.id,
        email: signer1.email,
        name: `${signer1.firstName} ${signer1.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.PENDING, // First signer hasn't signed yet
        accessToken: 'test-token-1',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const signer2Record = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer2.id,
        email: signer2.email,
        name: `${signer2.firstName} ${signer2.lastName}`,
        isExternal: false,
        order: 1,
        status: SignerStatus.PENDING,
        accessToken: 'test-token-2',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const params = {
        signatureRequestId: signatureRequest.id,
        signerId: signer2Record.id, // Trying to sign out of order
        email: signer2.email,
        password,
      };

      await expect(
        authenticateAndSignUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.notYourTurnWait',
      });
    });
  });
});
