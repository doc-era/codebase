import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { GetSignatureRequestUseCase } from './get-signature-request.useCase';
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
import { NotFoundException } from '@nestjs/common';
import { MockEventsModule } from '../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../events/events.module';

describe('GetSignatureRequestUseCase', () => {
  let module: TestingModule;
  let getSignatureRequestUseCase: GetSignatureRequestUseCase;
  let sequelize: Sequelize;
  let signatureRequestModel: typeof SignatureRequest;
  let signerModel: typeof SignatureRequestSigner;
  let signatureModel: typeof Signature;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    getSignatureRequestUseCase = module.get<GetSignatureRequestUseCase>(
      GetSignatureRequestUseCase,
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

  describe('Success Cases', () => {
    it('should get signature request with signers', async () => {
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
        organizationId: organization.id,
      };

      const result = await getSignatureRequestUseCase.execute(params);

      expect(result.id).toBe(signatureRequest.id);
      expect(result.status).toBe(SignatureRequestStatus.PENDING);
      expect(result.flowType).toBe(SignatureFlowType.PARALLEL);
      expect(result.message).toBe('Please sign');
      expect(result.signers).toBeDefined();
      expect(result.signers.length).toBe(1);
      expect(result.signers[0].id).toBe(signerRecord.id);
      expect(result.signers[0].email).toBe(signer.email);
    });

    it('should get signature request with signatures', async () => {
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
        status: SignerStatus.SIGNED,
        signedAt: new Date(),
        accessToken: 'test-token',
        tokenExpiresAt: new Date(Date.now() + 86400000),
      });

      const signature = await signatureModel.create({
        signatureRequestId: signatureRequest.id,
        signerId: signerRecord.id,
        userId: signer.id,
        authenticationMethod: 'email_password' as any,
        ipAddress: '192.168.1.1',
        userAgent: 'Test Agent',
      });

      const params = {
        signatureRequestId: signatureRequest.id,
        organizationId: organization.id,
      };

      const result = await getSignatureRequestUseCase.execute(params);

      expect(result.id).toBe(signatureRequest.id);
      expect(result.status).toBe(SignatureRequestStatus.COMPLETED);
      expect(result.signers[0].status).toBe(SignerStatus.SIGNED);
      expect(result.signers[0].signature).toBeDefined();
      expect(result.signers[0].signature.id).toBe(signature.id);
      expect(result.signers[0].signature.authenticationMethod).toBe(
        'email_password',
      );
    });

    it('should get signature request with document and version info', async () => {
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

      const params = {
        signatureRequestId: signatureRequest.id,
        organizationId: organization.id,
      };

      const result = await getSignatureRequestUseCase.execute(params);

      expect(result.id).toBe(signatureRequest.id);
      expect(result.documentId).toBe(document.id);
      expect(result.documentVersionId).toBe(version.id);
      expect(result.document).toBeDefined();
      expect(result.document.id).toBe(document.id);
      expect(result.document.name).toBe('Test Document');
      expect(result.version).toBeDefined();
      expect(result.version.id).toBe(version.id);
      expect(result.version.versionNumber).toBe(1);
    });
  });

  describe('Validation Cases', () => {
    it('should throw error if signature request not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        signatureRequestId: '00000000-0000-0000-0000-000000000000',
        organizationId: organization.id,
      };

      await expect(getSignatureRequestUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw error if signature request belongs to different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const requester = await createUser({
        data: { email: generateUniqueEmail('requester') },
      });

      await createOrganizationMember({
        data: { organizationId: organization1.id, userId: requester.id },
      });

      const storageFile = await createStorageFile({
        data: { originalFilename: 'test.pdf' },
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

      const signatureRequest = await signatureRequestModel.create({
        organizationId: organization1.id,
        documentId: document.id,
        documentVersionId: version.id,
        requestedByUserId: requester.id,
        status: SignatureRequestStatus.PENDING,
        flowType: SignatureFlowType.PARALLEL,
      });

      const params = {
        signatureRequestId: signatureRequest.id,
        organizationId: organization2.id, // Different organization
      };

      await expect(getSignatureRequestUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
