import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { ListSignatureRequestsUseCase } from './list-signature-requests.useCase';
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
import { createOrganizationDepartment } from '../../../../../../tests/factories/organizationDepartment.factory';
import { createDocumentDepartment } from '../../../../../../tests/factories/documentDepartment.factory';
import { generateUniqueDepartmentName } from '../../../../../../tests/helpers/organization';

describe('ListSignatureRequestsUseCase', () => {
  let module: TestingModule;
  let listSignatureRequestsUseCase: ListSignatureRequestsUseCase;
  let sequelize: Sequelize;
  let signatureRequestModel: typeof SignatureRequest;
  let signerModel: typeof SignatureRequestSigner;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListSignatureRequestsUseCase],
    }).compile();

    listSignatureRequestsUseCase = module.get<ListSignatureRequestsUseCase>(
      ListSignatureRequestsUseCase,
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
    it('should list all signature requests for organization', async () => {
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

      // Create multiple signature requests
      const request1 = await signatureRequestModel.create({
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: version.id,
        requestedByUserId: requester.id,
        status: SignatureRequestStatus.PENDING,
        flowType: SignatureFlowType.PARALLEL,
        message: 'First request',
      });

      await signerModel.create({
        signatureRequestId: request1.id,
        userId: signer.id,
        email: signer.email,
        name: `${signer.firstName} ${signer.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken: 'test-token-1',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const request2 = await signatureRequestModel.create({
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: version.id,
        requestedByUserId: requester.id,
        status: SignatureRequestStatus.COMPLETED,
        flowType: SignatureFlowType.SEQUENTIAL,
        message: 'Second request',
        completedAt: new Date(),
      });

      await signerModel.create({
        signatureRequestId: request2.id,
        userId: signer.id,
        email: signer.email,
        name: `${signer.firstName} ${signer.lastName}`,
        isExternal: false,
        order: 0,
        status: SignerStatus.SIGNED,
        signedAt: new Date(),
        accessToken: 'test-token-2',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const params = {
        organizationId: organization.id,
        userId: requester.id,
        limit: 10,
        offset: 0,
      };

      const result = await listSignatureRequestsUseCase.execute(params);

      expect(result.data.length).toBeGreaterThanOrEqual(2);
      expect(result.total).toBeGreaterThanOrEqual(2);
      expect(result.limit).toBe(10);
      expect(result.page).toBe(1);

      const requestIds = result.data.map((r) => r.id);
      expect(requestIds).toContain(request1.id);
      expect(requestIds).toContain(request2.id);
    });

    it('should filter by status', async () => {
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

      const pendingRequest = await signatureRequestModel.create({
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: version.id,
        requestedByUserId: requester.id,
        status: SignatureRequestStatus.PENDING,
        flowType: SignatureFlowType.PARALLEL,
      });

      await signatureRequestModel.create({
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: version.id,
        requestedByUserId: requester.id,
        status: SignatureRequestStatus.COMPLETED,
        flowType: SignatureFlowType.PARALLEL,
        completedAt: new Date(),
      });

      const params = {
        organizationId: organization.id,
        userId: requester.id,
        status: SignatureRequestStatus.PENDING,
        limit: 10,
        offset: 0,
      };

      const result = await listSignatureRequestsUseCase.execute(params);

      expect(result.data.length).toBeGreaterThanOrEqual(1);
      result.data.forEach((request) => {
        expect(request.status).toBe(SignatureRequestStatus.PENDING);
      });

      const pendingIds = result.data.map((r) => r.id);
      expect(pendingIds).toContain(pendingRequest.id);
    });

    it('should filter by document', async () => {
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

      const document1 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document 1',
          createdByUserId: requester.id,
        },
      });

      const version1 = await createDocumentVersion({
        data: {
          documentId: document1.id,
          versionNumber: 1,
          storageFileId: storageFile.id,
          uploadedByUserId: requester.id,
        },
      });

      const document2 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document 2',
          createdByUserId: requester.id,
        },
      });

      const version2 = await createDocumentVersion({
        data: {
          documentId: document2.id,
          versionNumber: 1,
          storageFileId: storageFile.id,
          uploadedByUserId: requester.id,
        },
      });

      const request1 = await signatureRequestModel.create({
        organizationId: organization.id,
        documentId: document1.id,
        documentVersionId: version1.id,
        requestedByUserId: requester.id,
        status: SignatureRequestStatus.PENDING,
        flowType: SignatureFlowType.PARALLEL,
      });

      await signatureRequestModel.create({
        organizationId: organization.id,
        documentId: document2.id,
        documentVersionId: version2.id,
        requestedByUserId: requester.id,
        status: SignatureRequestStatus.PENDING,
        flowType: SignatureFlowType.PARALLEL,
      });

      const params = {
        organizationId: organization.id,
        userId: requester.id,
        documentId: document1.id,
        limit: 10,
        offset: 0,
      };

      const result = await listSignatureRequestsUseCase.execute(params);

      expect(result.data.length).toBeGreaterThanOrEqual(1);
      result.data.forEach((request) => {
        expect(request.documentId).toBe(document1.id);
      });

      const documentIds = result.data.map((r) => r.id);
      expect(documentIds).toContain(request1.id);
    });

    it('should paginate results', async () => {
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

      // Create 5 signature requests
      for (let i = 0; i < 5; i++) {
        await signatureRequestModel.create({
          organizationId: organization.id,
          documentId: document.id,
          documentVersionId: version.id,
          requestedByUserId: requester.id,
          status: SignatureRequestStatus.PENDING,
          flowType: SignatureFlowType.PARALLEL,
        });
      }

      const params = {
        organizationId: organization.id,
        userId: requester.id,
        limit: 2,
        offset: 0,
      };

      const result = await listSignatureRequestsUseCase.execute(params);

      expect(result.data.length).toBeLessThanOrEqual(2);
      expect(result.total).toBeGreaterThanOrEqual(5);
    });
  });

  describe('Visibility', () => {
    it('hides requests for documents the user cannot see, unless they sent or sign them', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });
      const signer = await createUser({
        data: { email: generateUniqueEmail('signer') },
      });
      const outsider = await createUser({
        data: { email: generateUniqueEmail('outsider') },
      });
      for (const u of [requester, signer, outsider]) {
        await createOrganizationMember({
          data: { organizationId: organization.id, userId: u.id },
        });
      }
      const finance = await createOrganizationDepartment({
        organization,
        data: { name: generateUniqueDepartmentName() },
      });
      const storageFile = await createStorageFile({
        data: { originalFilename: 'folha.pdf' },
      });
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Folha',
          createdByUserId: requester.id,
        },
      });
      await createDocumentDepartment({
        data: { documentId: document.id, departmentId: finance.id },
      });
      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          versionNumber: 1,
          storageFileId: storageFile.id,
          uploadedByUserId: requester.id,
        },
      });
      const request = await signatureRequestModel.create({
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: version.id,
        requestedByUserId: requester.id,
        status: SignatureRequestStatus.PENDING,
        flowType: SignatureFlowType.PARALLEL,
      });
      await signerModel.create({
        signatureRequestId: request.id,
        userId: signer.id,
        email: signer.email,
        name: 'Signer',
        isExternal: false,
        order: 0,
        status: SignerStatus.PENDING,
        accessToken: `vis-${request.id}`,
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const as = (userId: string) =>
        listSignatureRequestsUseCase.execute({
          organizationId: organization.id,
          userId,
        });

      expect((await as(outsider.id)).total).toBe(0);
      expect((await as(requester.id)).data.map((r) => r.id)).toEqual([
        request.id,
      ]);
      expect((await as(signer.id)).data.map((r) => r.id)).toEqual([request.id]);
    });
  });
});
