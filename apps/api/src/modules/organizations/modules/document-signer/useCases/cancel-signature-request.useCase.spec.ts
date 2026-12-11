import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { CancelSignatureRequestUseCase } from './cancel-signature-request.useCase';
import { Sequelize } from 'sequelize-typescript';
import {
  SignatureRequest,
  SignatureRequestStatus,
  SignatureFlowType,
} from '../../../../../database/models/signature-request.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { createSignatureRequestScenario } from '../../../../../../tests/helpers/signature-request';

describe('CancelSignatureRequestUseCase', () => {
  let module: TestingModule;
  let cancelSignatureRequestUseCase: CancelSignatureRequestUseCase;
  let sequelize: Sequelize;
  let signatureRequestModel: typeof SignatureRequest;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [CancelSignatureRequestUseCase],
    }).compile();

    cancelSignatureRequestUseCase = module.get<CancelSignatureRequestUseCase>(
      CancelSignatureRequestUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    signatureRequestModel = sequelize.models
      .SignatureRequest as typeof SignatureRequest;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should cancel pending signature request', async () => {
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
        organizationId: organization.id,
        cancelledByUserId: requester.id,
        reason: 'Document needs revisions',
      };

      const result = await cancelSignatureRequestUseCase.execute(params);

      expect(result.id).toBe(signatureRequest.id);
      expect(result.status).toBe(SignatureRequestStatus.CANCELLED);
      expect(result.cancelledAt).toBeDefined();
      expect(result.cancellationReason).toBe('Document needs revisions');

      const updatedRequest = await signatureRequestModel.findByPk(
        signatureRequest.id,
      );
      expect(updatedRequest?.status).toBe(SignatureRequestStatus.CANCELLED);
      expect(updatedRequest?.cancelledAt).toBeDefined();
      expect(updatedRequest?.cancelledByUserId).toBe(requester.id);
      expect(updatedRequest?.cancellationReason).toBe(
        'Document needs revisions',
      );
    });

    it('should cancel in_progress signature request', async () => {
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
        status: SignatureRequestStatus.IN_PROGRESS,
        flowType: SignatureFlowType.PARALLEL,
        message: 'Please sign',
      });

      const params = {
        signatureRequestId: signatureRequest.id,
        organizationId: organization.id,
        cancelledByUserId: requester.id,
        reason: 'Need to update document',
      };

      const result = await cancelSignatureRequestUseCase.execute(params);

      expect(result.status).toBe(SignatureRequestStatus.CANCELLED);
    });
  });

  describe('Concurrency', () => {
    it('refuses when the last signature completes the request first; the request stays COMPLETED', async () => {
      const request = await createSignatureRequestScenario({
        request: { status: SignatureRequestStatus.IN_PROGRESS },
      });

      // The signing transaction holds the request lock (as SignatureCoreService
      // does) and completes it while the cancel is in flight.
      const signing = await sequelize.transaction();
      await signatureRequestModel.findByPk(request.id, {
        lock: signing.LOCK.NO_KEY_UPDATE,
        transaction: signing,
      });

      const cancel = cancelSignatureRequestUseCase
        .execute({
          signatureRequestId: request.id,
          organizationId: request.organizationId,
          cancelledByUserId: request.requestedByUserId,
          reason: 'Mudou de ideia',
        })
        .then(
          () => null,
          (error) => error,
        );
      // Let the cancel reach the database before the sign commits
      await new Promise((resolve) => setTimeout(resolve, 300));
      await signatureRequestModel.update(
        { status: SignatureRequestStatus.COMPLETED, completedAt: new Date() },
        { where: { id: request.id }, transaction: signing },
      );
      await signing.commit();

      const error = await cancel;
      expect(error).toMatchObject({
        status: 400,
        code: 'errors.signing.cancelAlreadyCompleted',
      });
      const reloaded = await signatureRequestModel.findByPk(request.id);
      expect(reloaded!.status).toBe(SignatureRequestStatus.COMPLETED);
      expect(reloaded!.cancelledAt).toBeNull();
    });
  });

  describe('Validation Cases', () => {
    it('should throw error if signature request not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const params = {
        signatureRequestId: '00000000-0000-0000-0000-000000000000',
        organizationId: organization.id,
        cancelledByUserId: requester.id,
        reason: 'Test',
      };

      await expect(
        cancelSignatureRequestUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.requestNotFound',
      });
    });

    it('should throw error if request is already completed', async () => {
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
        completedAt: new Date(),
      });

      const params = {
        signatureRequestId: signatureRequest.id,
        organizationId: organization.id,
        cancelledByUserId: requester.id,
        reason: 'Test',
      };

      await expect(
        cancelSignatureRequestUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.cancelAlreadyCompleted',
      });
    });

    it('should throw error if request is already cancelled', async () => {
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
        status: SignatureRequestStatus.CANCELLED,
        flowType: SignatureFlowType.PARALLEL,
        cancelledAt: new Date(),
        cancelledByUserId: requester.id,
        cancellationReason: 'Already cancelled',
      });

      const params = {
        signatureRequestId: signatureRequest.id,
        organizationId: organization.id,
        cancelledByUserId: requester.id,
        reason: 'Test',
      };

      await expect(
        cancelSignatureRequestUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.cancelAlreadyCancelled',
      });
    });
  });
});
