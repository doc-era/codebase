import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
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
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MockEventsModule } from '../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../events/events.module';

describe('CancelSignatureRequestUseCase', () => {
  let module: TestingModule;
  let cancelSignatureRequestUseCase: CancelSignatureRequestUseCase;
  let sequelize: Sequelize;
  let signatureRequestModel: typeof SignatureRequest;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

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
      ).rejects.toThrow(NotFoundException);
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
      ).rejects.toThrow(BadRequestException);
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
      ).rejects.toThrow(BadRequestException);
    });
  });
});
