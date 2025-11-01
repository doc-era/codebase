import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { CreateSignatureRequestUseCase } from './create-signature-request.useCase';
import { Sequelize } from 'sequelize-typescript';
import {
  SignatureRequest,
  SignatureFlowType,
} from '../../../../../database/models/signature-request.model';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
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

describe('CreateSignatureRequestUseCase', () => {
  let module: TestingModule;
  let createSignatureRequestUseCase: CreateSignatureRequestUseCase;
  let sequelize: Sequelize;
  let signatureRequestModel: typeof SignatureRequest;
  let signerModel: typeof SignatureRequestSigner;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    createSignatureRequestUseCase = module.get<CreateSignatureRequestUseCase>(
      CreateSignatureRequestUseCase,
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
    it('should create signature request with parallel flow', async () => {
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

      const params = {
        organizationId: organization.id,
        documentVersionId: version.id,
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
        message: 'Please sign this document',
        requestedByUserId: requester.id,
      };

      const result = await createSignatureRequestUseCase.execute(params);

      expect(result.id).toBeDefined();
      expect(result.status).toBe('pending');
      expect(result.flowType).toBe(SignatureFlowType.PARALLEL);
      expect(result.message).toBe('Please sign this document');
      expect(result.signers).toHaveLength(2);
      expect(result.signers[0].status).toBe('pending');
      expect(result.signers[0].accessToken).toBeDefined();

      const dbRequest = await signatureRequestModel.findByPk(result.id);
      expect(dbRequest).toBeDefined();
      expect(dbRequest?.documentVersionId).toBe(version.id);
    });

    it('should create signature request with sequential flow', async () => {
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

      const params = {
        organizationId: organization.id,
        documentVersionId: version.id,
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

      const result = await createSignatureRequestUseCase.execute(params);

      expect(result.id).toBeDefined();
      expect(result.flowType).toBe(SignatureFlowType.SEQUENTIAL);
      expect(result.signers).toHaveLength(2);
      expect(result.signers.find((s) => s.order === 0)).toBeDefined();
      expect(result.signers.find((s) => s.order === 1)).toBeDefined();
    });

    it('should create signature request with external signer', async () => {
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

      const params = {
        organizationId: organization.id,
        documentVersionId: version.id,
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

      const result = await createSignatureRequestUseCase.execute(params);

      expect(result.id).toBeDefined();
      expect(result.signers).toHaveLength(1);
      expect(result.signers[0].isExternal).toBe(true);
      expect(result.signers[0].userId).toBeNull();
      expect(result.signers[0].email).toBe('external@example.com');
    });
  });

  describe('Validation Cases', () => {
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

      const params = {
        organizationId: organization.id,
        documentVersionId: version.id,
        flowType: SignatureFlowType.PARALLEL,
        signers: [],
        requestedByUserId: requester.id,
      };

      await expect(
        createSignatureRequestUseCase.execute(params),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw error if document version not found', async () => {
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
        documentVersionId: '00000000-0000-0000-0000-000000000000',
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

      await expect(
        createSignatureRequestUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw error if requester is not organization member', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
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

      const params = {
        organizationId: organization.id,
        documentVersionId: version.id,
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

      await expect(
        createSignatureRequestUseCase.execute(params),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw error if sequential flow has duplicate orders', async () => {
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

      const params = {
        organizationId: organization.id,
        documentVersionId: version.id,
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
            order: 0, // Duplicate order
          },
        ],
        requestedByUserId: requester.id,
      };

      await expect(
        createSignatureRequestUseCase.execute(params),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw error if sequential flow orders are not continuous', async () => {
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

      const params = {
        organizationId: organization.id,
        documentVersionId: version.id,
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
            order: 2, // Should be 1
          },
        ],
        requestedByUserId: requester.id,
      };

      await expect(
        createSignatureRequestUseCase.execute(params),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
