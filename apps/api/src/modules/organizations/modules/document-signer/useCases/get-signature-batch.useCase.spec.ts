import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { CreateSignatureRequestUseCase } from './create-signature-request.useCase';
import { SignatureRequestCreatedPublisher } from '../events/signatureRequestCreated.publisher';
import { DecryptProtectedPdfUseCase } from './decrypt-protected-pdf.useCase';
import { GetFileUseCase } from '../../../../storage/useCases/getFile.useCase';
import { SaveFileRecordUseCase } from '../../../../storage/useCases/saveFileRecord.useCase';
import { GetSignatureBatchUseCase } from './get-signature-batch.useCase';
import { CreateSignatureBatchUseCase } from './create-signature-batch.useCase';
import { Sequelize } from 'sequelize-typescript';
import { SignatureBatch } from '../../../../../database/models/signature-batch.model';
import {
  SignatureRequest,
  SignatureFlowType,
  SignatureRequestStatus,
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
import { NotFoundException } from '@nestjs/common';

describe('GetSignatureBatchUseCase', () => {
  let module: TestingModule;
  let getSignatureBatchUseCase: GetSignatureBatchUseCase;
  let createSignatureBatchUseCase: CreateSignatureBatchUseCase;
  let sequelize: Sequelize;
  let signatureBatchModel: typeof SignatureBatch;
  let signatureRequestModel: typeof SignatureRequest;
  let signerModel: typeof SignatureRequestSigner;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        GetSignatureBatchUseCase,
        CreateSignatureBatchUseCase,
        CreateSignatureRequestUseCase,
        SignatureRequestCreatedPublisher,
        DecryptProtectedPdfUseCase,
        GetFileUseCase,
        SaveFileRecordUseCase,
      ],
    })
      .compile();

    getSignatureBatchUseCase = module.get<GetSignatureBatchUseCase>(
      GetSignatureBatchUseCase,
    );
    createSignatureBatchUseCase = module.get<CreateSignatureBatchUseCase>(
      CreateSignatureBatchUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    signatureBatchModel = sequelize.models
      .SignatureBatch as typeof SignatureBatch;
    signatureRequestModel = sequelize.models
      .SignatureRequest as typeof SignatureRequest;
    signerModel = sequelize.models
      .SignatureRequestSigner as typeof SignatureRequestSigner;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get batch with all signature requests and correct statistics', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const signer1 = await createUser({
        data: { email: generateUniqueEmail('signer1') },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer1.id },
      });

      // Create 3 documents
      const documents = [];
      for (let i = 0; i < 3; i++) {
        const storageFile = await createStorageFile({
          data: { originalFilename: `test-doc-${i}.pdf` },
        });

        const document = await createDocument({
          data: {
            organizationId: organization.id,
            name: `Test Document ${i}`,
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

        documents.push({
          documentId: document.id,
          documentVersionId: version.id,
        });
      }

      // Create batch
      const batchResult = await createSignatureBatchUseCase.execute({
        organizationId: organization.id,
        documents,
        flowType: SignatureFlowType.PARALLEL,
        signers: [
          {
            userId: signer1.id,
            email: signer1.email,
            name: `${signer1.firstName} ${signer1.lastName}`,
            isExternal: false,
            order: 0,
          },
        ],
        requestedByUserId: requester.id,
      });

      // Get batch
      const result = await getSignatureBatchUseCase.execute({
        batchId: batchResult.batch.id,
        organizationId: organization.id,
        userId: requester.id,
      });

      expect(result.id).toBe(batchResult.batch.id);
      expect(result.organizationId).toBe(organization.id);
      expect(result.createdByUserId).toBe(requester.id);
      expect(result.totalDocuments).toBe(3);
      expect(result.status).toBe('pending');

      // Check creator information
      expect(result.createdBy).toBeDefined();
      expect(result.createdBy.id).toBe(requester.id);
      expect(result.createdBy.firstName).toBe(requester.firstName);
      expect(result.createdBy.lastName).toBe(requester.lastName);
      expect(result.createdBy.email).toBe(requester.email);

      // Check signature requests
      expect(result.signatureRequests).toHaveLength(3);
      result.signatureRequests.forEach((req) => {
        expect(req.id).toBeDefined();
        expect(req.documentId).toBeDefined();
        expect(req.documentName).toBeDefined();
        expect(req.status).toBe(SignatureRequestStatus.PENDING);
        expect(req.signersCount).toBe(1);
        expect(req.signedCount).toBe(0);
      });

      // Check statistics
      expect(result.statistics.pending).toBe(3);
      expect(result.statistics.inProgress).toBe(0);
      expect(result.statistics.completed).toBe(0);
      expect(result.statistics.cancelled).toBe(0);
      expect(result.statistics.expired).toBe(0);
    });

    it('should calculate batch status as "in_progress" when some requests are in progress', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const signer1 = await createUser({
        data: { email: generateUniqueEmail('signer1') },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer1.id },
      });

      // Create 2 documents
      const documents = [];
      for (let i = 0; i < 2; i++) {
        const storageFile = await createStorageFile({
          data: { originalFilename: `test-doc-${i}.pdf` },
        });

        const document = await createDocument({
          data: {
            organizationId: organization.id,
            name: `Test Document ${i}`,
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

        documents.push({
          documentId: document.id,
          documentVersionId: version.id,
        });
      }

      // Create batch
      const batchResult = await createSignatureBatchUseCase.execute({
        organizationId: organization.id,
        documents,
        flowType: SignatureFlowType.PARALLEL,
        signers: [
          {
            userId: signer1.id,
            email: signer1.email,
            name: `${signer1.firstName} ${signer1.lastName}`,
            isExternal: false,
            order: 0,
          },
        ],
        requestedByUserId: requester.id,
      });

      // Update one request to in_progress
      await signatureRequestModel.update(
        { status: SignatureRequestStatus.IN_PROGRESS },
        { where: { id: batchResult.signatureRequests[0].id } },
      );

      // Get batch
      const result = await getSignatureBatchUseCase.execute({
        batchId: batchResult.batch.id,
        organizationId: organization.id,
        userId: requester.id,
      });

      expect(result.status).toBe('in_progress');
      expect(result.statistics.pending).toBe(1);
      expect(result.statistics.inProgress).toBe(1);
    });

    it('should calculate batch status as "completed" when all requests are completed', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const signer1 = await createUser({
        data: { email: generateUniqueEmail('signer1') },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer1.id },
      });

      // Create 2 documents
      const documents = [];
      for (let i = 0; i < 2; i++) {
        const storageFile = await createStorageFile({
          data: { originalFilename: `test-doc-${i}.pdf` },
        });

        const document = await createDocument({
          data: {
            organizationId: organization.id,
            name: `Test Document ${i}`,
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

        documents.push({
          documentId: document.id,
          documentVersionId: version.id,
        });
      }

      // Create batch
      const batchResult = await createSignatureBatchUseCase.execute({
        organizationId: organization.id,
        documents,
        flowType: SignatureFlowType.PARALLEL,
        signers: [
          {
            userId: signer1.id,
            email: signer1.email,
            name: `${signer1.firstName} ${signer1.lastName}`,
            isExternal: false,
            order: 0,
          },
        ],
        requestedByUserId: requester.id,
      });

      // Update all requests to completed
      for (const request of batchResult.signatureRequests) {
        await signatureRequestModel.update(
          { status: SignatureRequestStatus.COMPLETED },
          { where: { id: request.id } },
        );
      }

      // Get batch
      const result = await getSignatureBatchUseCase.execute({
        batchId: batchResult.batch.id,
        organizationId: organization.id,
        userId: requester.id,
      });

      expect(result.status).toBe('completed');
      expect(result.statistics.completed).toBe(2);
      expect(result.statistics.pending).toBe(0);
    });

    it('should calculate batch status as "cancelled" when all requests are cancelled', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const signer1 = await createUser({
        data: { email: generateUniqueEmail('signer1') },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer1.id },
      });

      const storageFile = await createStorageFile({
        data: { originalFilename: 'test-doc.pdf' },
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

      // Create batch with single document
      const batchResult = await createSignatureBatchUseCase.execute({
        organizationId: organization.id,
        documents: [
          {
            documentId: document.id,
            documentVersionId: version.id,
          },
        ],
        flowType: SignatureFlowType.PARALLEL,
        signers: [
          {
            userId: signer1.id,
            email: signer1.email,
            name: `${signer1.firstName} ${signer1.lastName}`,
            isExternal: false,
            order: 0,
          },
        ],
        requestedByUserId: requester.id,
      });

      // Cancel the request
      await signatureRequestModel.update(
        { status: SignatureRequestStatus.CANCELLED },
        { where: { id: batchResult.signatureRequests[0].id } },
      );

      // Get batch
      const result = await getSignatureBatchUseCase.execute({
        batchId: batchResult.batch.id,
        organizationId: organization.id,
        userId: requester.id,
      });

      expect(result.status).toBe('cancelled');
      expect(result.statistics.cancelled).toBe(1);
    });

    it('should count signed signers correctly', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const signer1 = await createUser({
        data: { email: generateUniqueEmail('signer1') },
      });

      const signer2 = await createUser({
        data: { email: generateUniqueEmail('signer2') },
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
        data: { originalFilename: 'test-doc.pdf' },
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

      // Create batch with 2 signers
      const batchResult = await createSignatureBatchUseCase.execute({
        organizationId: organization.id,
        documents: [
          {
            documentId: document.id,
            documentVersionId: version.id,
          },
        ],
        flowType: SignatureFlowType.PARALLEL,
        signers: [
          {
            userId: signer1.id,
            email: signer1.email,
            name: `${signer1.firstName} ${signer1.lastName}`,
            isExternal: false,
            order: 0,
          },
          {
            userId: signer2.id,
            email: signer2.email,
            name: `${signer2.firstName} ${signer2.lastName}`,
            isExternal: false,
            order: 0,
          },
        ],
        requestedByUserId: requester.id,
      });

      // Get signers for the request
      const signers = await signerModel.findAll({
        where: { signatureRequestId: batchResult.signatureRequests[0].id },
      });

      expect(signers).toHaveLength(2);

      // Mark one signer as signed
      await signerModel.update(
        { status: SignerStatus.SIGNED },
        { where: { id: signers[0].id } },
      );

      // Get batch
      const result = await getSignatureBatchUseCase.execute({
        batchId: batchResult.batch.id,
        organizationId: organization.id,
        userId: requester.id,
      });

      expect(result.signatureRequests[0].signersCount).toBe(2);
      expect(result.signatureRequests[0].signedCount).toBe(1);
    });

    it('should return signature requests ordered by creation date', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const signer1 = await createUser({
        data: { email: generateUniqueEmail('signer1') },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer1.id },
      });

      // Create 3 documents
      const documents = [];
      for (let i = 0; i < 3; i++) {
        const storageFile = await createStorageFile({
          data: { originalFilename: `test-doc-${i}.pdf` },
        });

        const document = await createDocument({
          data: {
            organizationId: organization.id,
            name: `Document ${i}`,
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

        documents.push({
          documentId: document.id,
          documentVersionId: version.id,
        });
      }

      // Create batch
      const batchResult = await createSignatureBatchUseCase.execute({
        organizationId: organization.id,
        documents,
        flowType: SignatureFlowType.PARALLEL,
        signers: [
          {
            userId: signer1.id,
            email: signer1.email,
            name: `${signer1.firstName} ${signer1.lastName}`,
            isExternal: false,
            order: 0,
          },
        ],
        requestedByUserId: requester.id,
      });

      // Get batch
      const result = await getSignatureBatchUseCase.execute({
        batchId: batchResult.batch.id,
        organizationId: organization.id,
        userId: requester.id,
      });

      // Verify order (should be ascending by creation date)
      for (let i = 0; i < result.signatureRequests.length - 1; i++) {
        const current = new Date(result.signatureRequests[i].createdAt);
        const next = new Date(result.signatureRequests[i + 1].createdAt);
        expect(current.getTime()).toBeLessThanOrEqual(next.getTime());
      }
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException when batch does not exist', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await expect(
        getSignatureBatchUseCase.execute({
          batchId: '00000000-0000-0000-0000-000000000000',
          organizationId: organization.id,
          userId: '00000000-0000-0000-0000-000000000000',
        }),
      ).rejects.toThrow(NotFoundException);

      await expect(
        getSignatureBatchUseCase.execute({
          batchId: '00000000-0000-0000-0000-000000000000',
          organizationId: organization.id,
          userId: '00000000-0000-0000-0000-000000000000',
        }),
      ).rejects.toThrow('Lote de assinaturas não encontrado');
    });

    it('should throw NotFoundException when batch belongs to different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const signer1 = await createUser({
        data: { email: generateUniqueEmail('signer1') },
      });

      await createOrganizationMember({
        data: { organizationId: organization1.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization1.id, userId: signer1.id },
      });

      const storageFile = await createStorageFile({
        data: { originalFilename: 'test-doc.pdf' },
      });

      const document = await createDocument({
        data: {
          organizationId: organization1.id,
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

      // Create batch in organization1
      const batchResult = await createSignatureBatchUseCase.execute({
        organizationId: organization1.id,
        documents: [
          {
            documentId: document.id,
            documentVersionId: version.id,
          },
        ],
        flowType: SignatureFlowType.PARALLEL,
        signers: [
          {
            userId: signer1.id,
            email: signer1.email,
            name: `${signer1.firstName} ${signer1.lastName}`,
            isExternal: false,
            order: 0,
          },
        ],
        requestedByUserId: requester.id,
      });

      // Try to get batch with organization2
      await expect(
        getSignatureBatchUseCase.execute({
          batchId: batchResult.batch.id,
          organizationId: organization2.id,
          userId: requester.id,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('Edge Cases', () => {
    it('should handle batch with mixed request statuses correctly', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      const signer1 = await createUser({
        data: { email: generateUniqueEmail('signer1') },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: signer1.id },
      });

      // Create 5 documents
      const documents = [];
      for (let i = 0; i < 5; i++) {
        const storageFile = await createStorageFile({
          data: { originalFilename: `test-doc-${i}.pdf` },
        });

        const document = await createDocument({
          data: {
            organizationId: organization.id,
            name: `Test Document ${i}`,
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

        documents.push({
          documentId: document.id,
          documentVersionId: version.id,
        });
      }

      // Create batch
      const batchResult = await createSignatureBatchUseCase.execute({
        organizationId: organization.id,
        documents,
        flowType: SignatureFlowType.PARALLEL,
        signers: [
          {
            userId: signer1.id,
            email: signer1.email,
            name: `${signer1.firstName} ${signer1.lastName}`,
            isExternal: false,
            order: 0,
          },
        ],
        requestedByUserId: requester.id,
      });

      // Update requests to different statuses
      await signatureRequestModel.update(
        { status: SignatureRequestStatus.COMPLETED },
        { where: { id: batchResult.signatureRequests[0].id } },
      );

      await signatureRequestModel.update(
        { status: SignatureRequestStatus.IN_PROGRESS },
        { where: { id: batchResult.signatureRequests[1].id } },
      );

      await signatureRequestModel.update(
        { status: SignatureRequestStatus.CANCELLED },
        { where: { id: batchResult.signatureRequests[2].id } },
      );

      await signatureRequestModel.update(
        { status: SignatureRequestStatus.EXPIRED },
        { where: { id: batchResult.signatureRequests[3].id } },
      );

      // Get batch
      const result = await getSignatureBatchUseCase.execute({
        batchId: batchResult.batch.id,
        organizationId: organization.id,
        userId: requester.id,
      });

      // Should be in_progress because at least one is completed or in_progress
      expect(result.status).toBe('in_progress');
      expect(result.statistics.pending).toBe(1);
      expect(result.statistics.inProgress).toBe(1);
      expect(result.statistics.completed).toBe(1);
      expect(result.statistics.cancelled).toBe(1);
      expect(result.statistics.expired).toBe(1);
    });
  });
});
