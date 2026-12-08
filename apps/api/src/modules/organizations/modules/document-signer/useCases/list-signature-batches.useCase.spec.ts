import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { CreateSignatureRequestUseCase } from './create-signature-request.useCase';
import { SignatureRequestCreatedPublisher } from '../events/signatureRequestCreated.publisher';
import { DecryptProtectedPdfUseCase } from './decrypt-protected-pdf.useCase';
import { GetFileUseCase } from '../../../../storage/useCases/getFile.useCase';
import { SaveFileRecordUseCase } from '../../../../storage/useCases/saveFileRecord.useCase';
import { ListSignatureBatchesUseCase } from './list-signature-batches.useCase';
import { CreateSignatureBatchUseCase } from './create-signature-batch.useCase';
import { Sequelize } from 'sequelize-typescript';
import { SignatureBatch } from '../../../../../database/models/signature-batch.model';
import {
  SignatureRequest,
  SignatureFlowType,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';

describe('ListSignatureBatchesUseCase', () => {
  let module: TestingModule;
  let listSignatureBatchesUseCase: ListSignatureBatchesUseCase;
  let createSignatureBatchUseCase: CreateSignatureBatchUseCase;
  let sequelize: Sequelize;
  let signatureBatchModel: typeof SignatureBatch;
  let signatureRequestModel: typeof SignatureRequest;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        ListSignatureBatchesUseCase,
        CreateSignatureBatchUseCase,
        CreateSignatureRequestUseCase,
        SignatureRequestCreatedPublisher,
        DecryptProtectedPdfUseCase,
        GetFileUseCase,
        SaveFileRecordUseCase,
      ],
    })
      .compile();

    listSignatureBatchesUseCase = module.get<ListSignatureBatchesUseCase>(
      ListSignatureBatchesUseCase,
    );
    createSignatureBatchUseCase = module.get<CreateSignatureBatchUseCase>(
      CreateSignatureBatchUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    signatureBatchModel = sequelize.models
      .SignatureBatch as typeof SignatureBatch;
    signatureRequestModel = sequelize.models
      .SignatureRequest as typeof SignatureRequest;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all batches without filters', async () => {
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

      // Create 3 batches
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

        await createSignatureBatchUseCase.execute({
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
      }

      const result = await listSignatureBatchesUseCase.execute({
        organizationId: organization.id,
      });

      expect(result.batches).toHaveLength(3);
      expect(result.total).toBe(3);
      expect(result.page).toBe(1);
      expect(result.totalPages).toBe(1);

      result.batches.forEach((batch) => {
        expect(batch.id).toBeDefined();
        expect(batch.organizationId).toBe(organization.id);
        expect(batch.createdBy).toBeDefined();
        expect(batch.totalDocuments).toBe(1);
        expect(batch.status).toBe('pending');
        expect(batch.statistics).toBeDefined();
      });
    });

    it('should paginate results correctly', async () => {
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

      // Create 5 batches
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

        await createSignatureBatchUseCase.execute({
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
      }

      // First page
      const page1 = await listSignatureBatchesUseCase.execute({
        organizationId: organization.id,
        page: 1,
        limit: 2,
      });

      expect(page1.batches).toHaveLength(2);
      expect(page1.total).toBe(5);
      expect(page1.page).toBe(1);
      expect(page1.totalPages).toBe(3);

      // Second page
      const page2 = await listSignatureBatchesUseCase.execute({
        organizationId: organization.id,
        page: 2,
        limit: 2,
      });

      expect(page2.batches).toHaveLength(2);
      expect(page2.total).toBe(5);
      expect(page2.page).toBe(2);
      expect(page2.totalPages).toBe(3);

      // Third page
      const page3 = await listSignatureBatchesUseCase.execute({
        organizationId: organization.id,
        page: 3,
        limit: 2,
      });

      expect(page3.batches).toHaveLength(1);
      expect(page3.total).toBe(5);
      expect(page3.page).toBe(3);
      expect(page3.totalPages).toBe(3);
    });

    it('should filter batches by status', async () => {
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

      // Create 3 batches
      const batchIds = [];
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

        const batch = await createSignatureBatchUseCase.execute({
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

        batchIds.push(batch.batch.id);
      }

      // Update first batch requests to completed
      const batch1Requests = await signatureRequestModel.findAll({
        where: { batchId: batchIds[0] },
      });
      for (const req of batch1Requests) {
        await req.update({ status: SignatureRequestStatus.COMPLETED });
      }

      // Update second batch requests to in_progress
      const batch2Requests = await signatureRequestModel.findAll({
        where: { batchId: batchIds[1] },
      });
      for (const req of batch2Requests) {
        await req.update({ status: SignatureRequestStatus.IN_PROGRESS });
      }

      // Filter by completed
      const completedResult = await listSignatureBatchesUseCase.execute({
        organizationId: organization.id,
        status: 'completed',
      });

      expect(completedResult.batches).toHaveLength(1);
      expect(completedResult.batches[0].status).toBe('completed');

      // Filter by in_progress
      const inProgressResult = await listSignatureBatchesUseCase.execute({
        organizationId: organization.id,
        status: 'in_progress',
      });

      expect(inProgressResult.batches).toHaveLength(1);
      expect(inProgressResult.batches[0].status).toBe('in_progress');

      // Filter by pending
      const pendingResult = await listSignatureBatchesUseCase.execute({
        organizationId: organization.id,
        status: 'pending',
      });

      expect(pendingResult.batches).toHaveLength(1);
      expect(pendingResult.batches[0].status).toBe('pending');
    });

    it('should return batches ordered by creation date (DESC)', async () => {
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

      // Create 3 batches
      const createdBatches = [];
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

        const batch = await createSignatureBatchUseCase.execute({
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

        createdBatches.push(batch);

        // Add small delay to ensure different creation times
        await new Promise((resolve) => setTimeout(resolve, 10));
      }

      const result = await listSignatureBatchesUseCase.execute({
        organizationId: organization.id,
      });

      expect(result.batches).toHaveLength(3);

      // Verify descending order (newest first)
      for (let i = 0; i < result.batches.length - 1; i++) {
        const current = new Date(result.batches[i].createdAt);
        const next = new Date(result.batches[i + 1].createdAt);
        expect(current.getTime()).toBeGreaterThanOrEqual(next.getTime());
      }
    });

    it('should calculate statistics correctly for each batch', async () => {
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

      // Create batch with 3 documents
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

      const batch = await createSignatureBatchUseCase.execute({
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
      const requests = await signatureRequestModel.findAll({
        where: { batchId: batch.batch.id },
      });

      await requests[0].update({ status: SignatureRequestStatus.COMPLETED });
      await requests[1].update({ status: SignatureRequestStatus.IN_PROGRESS });
      // requests[2] stays as PENDING

      const result = await listSignatureBatchesUseCase.execute({
        organizationId: organization.id,
      });

      expect(result.batches).toHaveLength(1);
      expect(result.batches[0].statistics.completed).toBe(1);
      expect(result.batches[0].statistics.inProgress).toBe(1);
      expect(result.batches[0].statistics.pending).toBe(1);
      expect(result.batches[0].statistics.cancelled).toBe(0);
      expect(result.batches[0].statistics.expired).toBe(0);
    });

    it('should include creator information for each batch', async () => {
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

      await createSignatureBatchUseCase.execute({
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

      const result = await listSignatureBatchesUseCase.execute({
        organizationId: organization.id,
      });

      expect(result.batches).toHaveLength(1);
      expect(result.batches[0].createdBy).toBeDefined();
      expect(result.batches[0].createdBy.id).toBe(requester.id);
      expect(result.batches[0].createdBy.firstName).toBe(requester.firstName);
      expect(result.batches[0].createdBy.lastName).toBe(requester.lastName);
      expect(result.batches[0].createdBy.email).toBe(requester.email);
    });
  });

  describe('Edge Cases', () => {
    it('should return empty array when organization has no batches', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const result = await listSignatureBatchesUseCase.execute({
        organizationId: organization.id,
      });

      expect(result.batches).toHaveLength(0);
      expect(result.total).toBe(0);
      expect(result.page).toBe(1);
      expect(result.totalPages).toBe(0);
    });

    it('should return empty array when filtered status has no matches', async () => {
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

      // Create batch with pending status
      await createSignatureBatchUseCase.execute({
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

      // Filter by completed (should return empty)
      const result = await listSignatureBatchesUseCase.execute({
        organizationId: organization.id,
        status: 'completed',
      });

      expect(result.batches).toHaveLength(0);
      expect(result.total).toBe(0);
    });

    it('should return empty page when requesting page beyond available pages', async () => {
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

      // Create 2 batches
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

        await createSignatureBatchUseCase.execute({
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
      }

      // Request page 5 (beyond available)
      const result = await listSignatureBatchesUseCase.execute({
        organizationId: organization.id,
        page: 5,
        limit: 10,
      });

      expect(result.batches).toHaveLength(0);
      expect(result.total).toBe(2);
      expect(result.page).toBe(5);
      expect(result.totalPages).toBe(1);
    });

    it('should isolate batches by organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester1 = await createUser({
        data: { email: generateUniqueEmail('requester1') },
      });

      const requester2 = await createUser({
        data: { email: generateUniqueEmail('requester2') },
      });

      const signer1 = await createUser({
        data: { email: generateUniqueEmail('signer1') },
      });

      await createOrganizationMember({
        data: { organizationId: organization1.id, userId: requester1.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization1.id, userId: signer1.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization2.id, userId: requester2.id },
      });

      await createOrganizationMember({
        data: { organizationId: organization2.id, userId: signer1.id },
      });

      // Create batch for org1
      const storageFile1 = await createStorageFile({
        data: { originalFilename: 'test-doc-1.pdf' },
      });

      const document1 = await createDocument({
        data: {
          organizationId: organization1.id,
          name: 'Org1 Document',
          createdByUserId: requester1.id,
        },
      });

      const version1 = await createDocumentVersion({
        data: {
          documentId: document1.id,
          versionNumber: 1,
          storageFileId: storageFile1.id,
          uploadedByUserId: requester1.id,
        },
      });

      await createSignatureBatchUseCase.execute({
        organizationId: organization1.id,
        documents: [
          {
            documentId: document1.id,
            documentVersionId: version1.id,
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
        requestedByUserId: requester1.id,
      });

      // Create batch for org2
      const storageFile2 = await createStorageFile({
        data: { originalFilename: 'test-doc-2.pdf' },
      });

      const document2 = await createDocument({
        data: {
          organizationId: organization2.id,
          name: 'Org2 Document',
          createdByUserId: requester2.id,
        },
      });

      const version2 = await createDocumentVersion({
        data: {
          documentId: document2.id,
          versionNumber: 1,
          storageFileId: storageFile2.id,
          uploadedByUserId: requester2.id,
        },
      });

      await createSignatureBatchUseCase.execute({
        organizationId: organization2.id,
        documents: [
          {
            documentId: document2.id,
            documentVersionId: version2.id,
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
        requestedByUserId: requester2.id,
      });

      // List for org1
      const result1 = await listSignatureBatchesUseCase.execute({
        organizationId: organization1.id,
      });

      expect(result1.batches).toHaveLength(1);
      expect(result1.batches[0].organizationId).toBe(organization1.id);

      // List for org2
      const result2 = await listSignatureBatchesUseCase.execute({
        organizationId: organization2.id,
      });

      expect(result2.batches).toHaveLength(1);
      expect(result2.batches[0].organizationId).toBe(organization2.id);
    });
  });
});

