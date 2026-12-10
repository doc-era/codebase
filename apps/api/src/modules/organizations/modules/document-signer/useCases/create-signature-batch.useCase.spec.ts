import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { CreateSignatureRequestUseCase } from './create-signature-request.useCase';
import { SignatureRequestCreatedPublisher } from '../events/signatureRequestCreated.publisher';
import { DecryptProtectedPdfUseCase } from './decrypt-protected-pdf.useCase';
import { GetFileUseCase } from '../../../../storage/useCases/getFile.useCase';
import { SaveFileRecordUseCase } from '../../../../storage/useCases/saveFileRecord.useCase';
import { CreateSignatureBatchUseCase } from './create-signature-batch.useCase';
import { Sequelize } from 'sequelize-typescript';
import { SignatureBatch } from '../../../../../database/models/signature-batch.model';
import {
  SignatureRequest,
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
import { BadRequestException } from '@nestjs/common';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';

describe('CreateSignatureBatchUseCase', () => {
  let module: TestingModule;
  let createSignatureBatchUseCase: CreateSignatureBatchUseCase;
  let sequelize: Sequelize;
  let signatureBatchModel: typeof SignatureBatch;
  let signatureRequestModel: typeof SignatureRequest;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CreateSignatureBatchUseCase,
        CreateSignatureRequestUseCase,
        SignatureRequestCreatedPublisher,
        DecryptProtectedPdfUseCase,
        GetFileUseCase,
        SaveFileRecordUseCase,
      ],
    }).compile();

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
    it('should create signature batch with parallel flow for multiple documents', async () => {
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

      // Create 3 documents with versions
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

      const params = {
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
          {
            userId: signer2.id,
            email: signer2.email,
            name: `${signer2.firstName} ${signer2.lastName}`,
            isExternal: false,
            order: 0,
          },
        ],
        message: 'Please sign these documents',
        requestedByUserId: requester.id,
      };

      const result = await createSignatureBatchUseCase.execute(params);

      // Check batch creation
      expect(result.batch.id).toBeDefined();
      expect(result.batch.organizationId).toBe(organization.id);
      expect(result.batch.createdByUserId).toBe(requester.id);
      expect(result.batch.totalDocuments).toBe(3);
      expect(result.batch.createdAt).toBeDefined();

      // Check signature requests creation
      expect(result.signatureRequests).toHaveLength(3);
      result.signatureRequests.forEach((req) => {
        expect(req.id).toBeDefined();
        expect(req.batchId).toBe(result.batch.id);
        expect(req.documentId).toBeDefined();
        expect(req.documentVersionId).toBeDefined();
      });

      // Verify batch exists in database
      const dbBatch = await signatureBatchModel.findByPk(result.batch.id);
      expect(dbBatch).toBeDefined();
      expect(dbBatch?.totalDocuments).toBe(3);
      expect(dbBatch?.metadata).toBeDefined();
      expect(dbBatch?.metadata?.flowType).toBe(SignatureFlowType.PARALLEL);
      expect(dbBatch?.metadata?.signersCount).toBe(2);
      expect(dbBatch?.metadata?.documentIds).toHaveLength(3);

      // Verify all signature requests exist and are linked to batch
      const dbRequests = await signatureRequestModel.findAll({
        where: { batchId: result.batch.id },
      });
      expect(dbRequests).toHaveLength(3);
      dbRequests.forEach((req) => {
        expect(req.flowType).toBe(SignatureFlowType.PARALLEL);
        expect(req.message).toBe('Please sign these documents');
      });
    });

    it('should create signature batch with sequential flow', async () => {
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

      // Create 2 documents with versions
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

      const params = {
        organizationId: organization.id,
        documents,
        flowType: SignatureFlowType.SEQUENTIAL,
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
            order: 1,
          },
        ],
        requestedByUserId: requester.id,
      };

      const result = await createSignatureBatchUseCase.execute(params);

      expect(result.batch.id).toBeDefined();
      expect(result.signatureRequests).toHaveLength(2);

      // Verify sequential flow in database
      const dbRequests = await signatureRequestModel.findAll({
        where: { batchId: result.batch.id },
      });
      expect(dbRequests).toHaveLength(2);
      dbRequests.forEach((req) => {
        expect(req.flowType).toBe(SignatureFlowType.SEQUENTIAL);
      });
    });

    it('should create signature batch with external signers', async () => {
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

      const params = {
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
            email: 'external1@example.com',
            name: 'External Signer 1',
            isExternal: true,
            order: 0,
          },
          {
            email: 'external2@example.com',
            name: 'External Signer 2',
            isExternal: true,
            order: 0,
          },
        ],
        requestedByUserId: requester.id,
      };

      const result = await createSignatureBatchUseCase.execute(params);

      expect(result.batch.id).toBeDefined();
      expect(result.signatureRequests).toHaveLength(1);

      // Verify batch metadata includes external signers
      const dbBatch = await signatureBatchModel.findByPk(result.batch.id);
      expect(dbBatch?.metadata?.signersCount).toBe(2);
    });

    it('should create signature batch with expiration date', async () => {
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

      const expirationDate = new Date();
      expirationDate.setDate(expirationDate.getDate() + 7);

      const params = {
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
        expiresAt: expirationDate,
        requestedByUserId: requester.id,
      };

      const result = await createSignatureBatchUseCase.execute(params);

      expect(result.batch.id).toBeDefined();
      expect(result.signatureRequests).toHaveLength(1);

      // Verify expiration date was set on signature requests
      const dbRequest = await signatureRequestModel.findByPk(
        result.signatureRequests[0].id,
      );
      expect(dbRequest?.expiresAt).toBeDefined();
    });
  });

  describe('Validation Cases', () => {
    it('should throw error if no documents provided', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
      });

      const params = {
        organizationId: organization.id,
        documents: [],
        flowType: SignatureFlowType.PARALLEL,
        signers: [
          {
            email: 'signer@example.com',
            name: 'Signer',
            isExternal: true,
            order: 0,
          },
        ],
        requestedByUserId: requester.id,
      };

      await expect(createSignatureBatchUseCase.execute(params)).rejects.toThrow(
        BadRequestException,
      );

      await expect(createSignatureBatchUseCase.execute(params)).rejects.toThrow(
        'Pelo menos um documento é necessário',
      );
    });

    it('should throw error if no signers provided', async () => {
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

      const params = {
        organizationId: organization.id,
        documents: [
          {
            documentId: document.id,
            documentVersionId: version.id,
          },
        ],
        flowType: SignatureFlowType.PARALLEL,
        signers: [],
        requestedByUserId: requester.id,
      };

      await expect(createSignatureBatchUseCase.execute(params)).rejects.toThrow(
        BadRequestException,
      );

      await expect(createSignatureBatchUseCase.execute(params)).rejects.toThrow(
        'Pelo menos um signatário é necessário',
      );
    });

    it('should throw error if signers have custom positioning', async () => {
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

      const params = {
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
            signaturePosition: {
              pageNumber: 1,
              x: 100,
              y: 200,
              width: 250,
              height: 100,
            },
          } as any,
        ],
        requestedByUserId: requester.id,
      };

      await expect(createSignatureBatchUseCase.execute(params)).rejects.toThrow(
        BadRequestException,
      );

      await expect(createSignatureBatchUseCase.execute(params)).rejects.toThrow(
        'Assinaturas em lote não suportam posicionamento customizado',
      );
    });

    it('should rollback entire transaction if one signature request fails', async () => {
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

      const params = {
        organizationId: organization.id,
        documents: [
          {
            documentId: document.id,
            documentVersionId: version.id,
          },
          {
            documentId: document.id,
            documentVersionId: '00000000-0000-0000-0000-000000000000', // Invalid version
          },
        ],
        flowType: SignatureFlowType.PARALLEL,
        signers: [
          {
            email: 'signer@example.com',
            name: 'Signer',
            isExternal: true,
            order: 0,
          },
        ],
        requestedByUserId: requester.id,
      };

      // Should throw error and rollback
      await expect(
        createSignatureBatchUseCase.execute(params),
      ).rejects.toThrow();

      // Verify no batch was created
      const batches = await signatureBatchModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(batches).toHaveLength(0);

      // Verify no signature requests were created
      const requests = await signatureRequestModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(requests).toHaveLength(0);
    });
  });

  describe('Multiple Documents and Same Signers', () => {
    it('should create multiple signature requests with same signers for each document', async () => {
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

      const params = {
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
      };

      const result = await createSignatureBatchUseCase.execute(params);

      expect(result.batch.totalDocuments).toBe(5);
      expect(result.signatureRequests).toHaveLength(5);

      // Verify all signature requests have the same signer
      const dbRequests = await signatureRequestModel.findAll({
        where: { batchId: result.batch.id },
        include: ['signers'],
      });

      expect(dbRequests).toHaveLength(5);
      dbRequests.forEach((req) => {
        expect(req.signers).toHaveLength(1);
        expect(req.signers[0].email).toBe(signer1.email);
      });
    });

    it('should link all signature requests to the same batch', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      await createOrganizationMember({
        data: { organizationId: organization.id, userId: requester.id },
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

      const params = {
        organizationId: organization.id,
        documents,
        flowType: SignatureFlowType.PARALLEL,
        signers: [
          {
            email: 'external@example.com',
            name: 'External Signer',
            isExternal: true,
            order: 0,
          },
        ],
        requestedByUserId: requester.id,
      };

      const result = await createSignatureBatchUseCase.execute(params);

      // Verify all signature requests have the same batchId
      const batchId = result.batch.id;
      result.signatureRequests.forEach((req) => {
        expect(req.batchId).toBe(batchId);
      });

      // Verify in database
      const dbRequests = await signatureRequestModel.findAll({
        where: { batchId },
      });

      expect(dbRequests).toHaveLength(3);
      dbRequests.forEach((req) => {
        expect(req.batchId).toBe(batchId);
      });
    });
  });

  describe('client signers (customerId)', () => {
    const setup = async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });
      const member = await createOrganizationMember({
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
      return { organization, requester, member, document, version };
    };

    const paramsFor = (
      ctx: Awaited<ReturnType<typeof setup>>,
      customerId: string,
    ) => ({
      organizationId: ctx.organization.id,
      documents: [
        { documentId: ctx.document.id, documentVersionId: ctx.version.id },
      ],
      flowType: SignatureFlowType.PARALLEL,
      signers: [
        {
          customerId,
          email: 'cliente@example.com',
          name: 'Cliente',
          isExternal: true,
          order: 0,
        },
      ],
      requestedByUserId: ctx.requester.id,
    });

    it('stores the customerId on each created signer', async () => {
      const ctx = await setup();
      const customer = await createCustomer({
        data: {
          organizationId: ctx.organization.id,
          createdByMemberId: ctx.member.id,
        },
      });

      const result = await createSignatureBatchUseCase.execute(
        paramsFor(ctx, customer.id),
      );

      const signers = await SignatureRequestSigner.findAll({
        where: { signatureRequestId: result.signatureRequests[0].id },
      });
      expect(signers).toHaveLength(1);
      expect(signers[0].customerId).toBe(customer.id);
    });

    it('rejects a customer of another organization', async () => {
      const ctx = await setup();
      const other = await setup();
      const foreign = await createCustomer({
        data: {
          organizationId: other.organization.id,
          createdByMemberId: other.member.id,
        },
      });

      await expect(
        createSignatureBatchUseCase.execute(paramsFor(ctx, foreign.id)),
      ).rejects.toThrow('Cliente inválido');
    });
  });
});
