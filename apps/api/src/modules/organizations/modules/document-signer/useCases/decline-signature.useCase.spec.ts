import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { DeclineSignatureUseCase } from './decline-signature.useCase';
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
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import {
  createExternalSigner,
  createSignatureRequestScenario,
} from '../../../../../../tests/helpers/signature-request';

describe('DeclineSignatureUseCase', () => {
  let module: TestingModule;
  let declineSignatureUseCase: DeclineSignatureUseCase;
  let sequelize: Sequelize;
  let signatureRequestModel: typeof SignatureRequest;
  let signerModel: typeof SignatureRequestSigner;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [DeclineSignatureUseCase],
    }).compile();

    declineSignatureUseCase = module.get<DeclineSignatureUseCase>(
      DeclineSignatureUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    signatureRequestModel = sequelize.models
      .SignatureRequest as typeof SignatureRequest;
    signerModel = sequelize.models
      .SignatureRequestSigner as typeof SignatureRequestSigner;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should decline signature', async () => {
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
        reason: 'Document has errors',
      };

      const result = await declineSignatureUseCase.execute(params);

      expect(result.signerId).toBe(signerRecord.id);
      expect(result.status).toBe(SignerStatus.DECLINED);
      expect(result.declinedAt).toBeDefined();
      expect(result.declineReason).toBe('Document has errors');

      const updatedSigner = await signerModel.findByPk(signerRecord.id);
      expect(updatedSigner?.status).toBe(SignerStatus.DECLINED);
      expect(updatedSigner?.declinedAt).toBeDefined();
      expect(updatedSigner?.declineReason).toBe('Document has errors');
    });
  });

  describe('Concurrency', () => {
    it('refuses when the signer signs first; the signer stays SIGNED', async () => {
      const request = await createSignatureRequestScenario({
        request: { status: SignatureRequestStatus.IN_PROGRESS },
      });
      const signer = await createExternalSigner(request);

      // The signing transaction holds the signer lock (as the sign flows do)
      // and signs while the decline is in flight.
      const signing = await sequelize.transaction();
      await signerModel.findByPk(signer.id, {
        lock: signing.LOCK.UPDATE,
        transaction: signing,
      });

      const decline = declineSignatureUseCase
        .execute({
          signatureRequestId: request.id,
          signerId: signer.id,
          reason: 'Não concordo',
        })
        .then(
          () => null,
          (error) => error,
        );
      // Let the decline reach the database before the sign commits
      await new Promise((resolve) => setTimeout(resolve, 300));
      await signerModel.update(
        { status: SignerStatus.SIGNED, signedAt: new Date() },
        { where: { id: signer.id }, transaction: signing },
      );
      await signing.commit();

      const error = await decline;
      expect(error).toMatchObject({
        status: 400,
        code: 'errors.portal.signatures.declineAlreadySigned',
      });
      const reloaded = await signerModel.findByPk(signer.id);
      expect(reloaded!.status).toBe(SignerStatus.SIGNED);
      expect(reloaded!.declinedAt).toBeNull();
    });
  });

  describe('Validation Cases', () => {
    it('should throw error if signature request not found', async () => {
      const params = {
        signatureRequestId: '00000000-0000-0000-0000-000000000000',
        signerId: '00000000-0000-0000-0000-000000000000',
        reason: 'Test',
      };

      await expect(
        declineSignatureUseCase.execute(params),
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
        reason: 'Test',
      };

      await expect(
        declineSignatureUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.portal.signatures.declineSignerNotFound',
      });
    });

    it('should throw error if request is completed', async () => {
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
        status: SignatureRequestStatus.COMPLETED,
        flowType: SignatureFlowType.PARALLEL,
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
        reason: 'Test',
      };

      await expect(
        declineSignatureUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.requestCompleted',
      });
    });

    it('should throw error if already signed', async () => {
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
        status: SignatureRequestStatus.IN_PROGRESS,
        flowType: SignatureFlowType.PARALLEL,
      });

      const signerRecord = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer.id,
        email: signer.email,
        name: `${signer.firstName} ${signer.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.SIGNED,
        signedAt: new Date(),
        accessToken: 'test-token',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const params = {
        signatureRequestId: signatureRequest.id,
        signerId: signerRecord.id,
        reason: 'Test',
      };

      await expect(
        declineSignatureUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.portal.signatures.declineAlreadySigned',
      });
    });

    it('should throw error if already declined', async () => {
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
      });

      const signerRecord = await signerModel.create({
        signatureRequestId: signatureRequest.id,
        userId: signer.id,
        email: signer.email,
        name: `${signer.firstName} ${signer.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.DECLINED,
        declinedAt: new Date(),
        declineReason: 'Already declined',
        accessToken: 'test-token',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const params = {
        signatureRequestId: signatureRequest.id,
        signerId: signerRecord.id,
        reason: 'Test',
      };

      await expect(
        declineSignatureUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.portal.signatures.declineAlreadyDeclined',
      });
    });
  });
});
