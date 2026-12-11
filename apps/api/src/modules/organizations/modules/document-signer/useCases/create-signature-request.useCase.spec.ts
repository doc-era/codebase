import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { SignatureRequestCreatedPublisher } from '../events/signatureRequestCreated.publisher';
import { DecryptProtectedPdfUseCase } from './decrypt-protected-pdf.useCase';
import { GetFileUseCase } from '../../../../storage/useCases/getFile.useCase';
import { SaveFileRecordUseCase } from '../../../../storage/useCases/saveFileRecord.useCase';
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
import { createCustomer } from '../../../../../../tests/factories/customer.factory';
import { validateDto } from '../../../../../../tests/helpers/validation';
import { CreateSignatureRequestDto } from '../dto/create-signature-request.dto';

describe('CreateSignatureRequestUseCase', () => {
  let module: TestingModule;
  let createSignatureRequestUseCase: CreateSignatureRequestUseCase;
  let sequelize: Sequelize;
  let signatureRequestModel: typeof SignatureRequest;
  let signerModel: typeof SignatureRequestSigner;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CreateSignatureRequestUseCase,
        SignatureRequestCreatedPublisher,
        DecryptProtectedPdfUseCase,
        GetFileUseCase,
        SaveFileRecordUseCase,
      ],
    }).compile();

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
    // Skipping due to pdf-parse/worker dynamic import issue in Jest
    // The test logic is correct, but module initialization fails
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
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.signersRequired',
      });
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
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.versionNotFound',
      });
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
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.userNotOrgMember',
      });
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
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.orderUnique',
      });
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
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.orderSequential',
      });
    });
  });

  describe('Custom Signature Positions', () => {
    it('should create signature request with custom positions', async () => {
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
            signaturePosition: {
              pageNumber: 1,
              x: 100,
              y: 200,
              width: 250,
              height: 100,
            },
          },
        ],
        requestedByUserId: requester.id,
      };

      const result = await createSignatureRequestUseCase.execute(params);

      expect(result.id).toBeDefined();
      expect(result.signers).toHaveLength(1);

      // Check that position data was saved in the database
      const dbSigner = await signerModel.findByPk(result.signers[0].id);
      expect(dbSigner).toBeDefined();
      expect(dbSigner?.signaturePageNumber).toBe(1);
      expect(Number(dbSigner?.signaturePositionX)).toBe(100);
      expect(Number(dbSigner?.signaturePositionY)).toBe(200);
      expect(Number(dbSigner?.signatureWidth)).toBe(250);
      expect(Number(dbSigner?.signatureHeight)).toBe(100);
    });

    it('should create signature request without custom positions (default behavior)', async () => {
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
            // No signaturePosition provided
          },
        ],
        requestedByUserId: requester.id,
      };

      const result = await createSignatureRequestUseCase.execute(params);

      expect(result.id).toBeDefined();
      expect(result.signers).toHaveLength(1);

      // Check that position fields are null (default behavior)
      const dbSigner = await signerModel.findByPk(result.signers[0].id);
      expect(dbSigner).toBeDefined();
      expect(dbSigner?.signaturePageNumber).toBeNull();
      expect(dbSigner?.signaturePositionX).toBeNull();
      expect(dbSigner?.signaturePositionY).toBeNull();
    });

    it('should create signature request with mixed positioning (some custom, some default)', async () => {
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
            signaturePosition: {
              pageNumber: 1,
              x: 50,
              y: 50,
              width: 200,
              height: 80,
            },
          },
          {
            userId: signer2.id,
            email: signer2.email,
            name: `${signer2.firstName} ${signer2.lastName}`,
            isExternal: false,
            order: 0,
            // No position - will use default
          },
        ],
        requestedByUserId: requester.id,
      };

      const result = await createSignatureRequestUseCase.execute(params);

      expect(result.id).toBeDefined();
      expect(result.signers).toHaveLength(2);

      // Check first signer has custom position
      const dbSigner1 = await signerModel.findByPk(result.signers[0].id);
      expect(dbSigner1?.signaturePageNumber).toBe(1);
      expect(Number(dbSigner1?.signaturePositionX)).toBe(50);

      // Check second signer has null position (default)
      const dbSigner2 = await signerModel.findByPk(result.signers[1].id);
      expect(dbSigner2?.signaturePageNumber).toBeNull();
      expect(dbSigner2?.signaturePositionX).toBeNull();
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
      return { organization, requester, member, version };
    };

    const paramsFor = (
      ctx: Awaited<ReturnType<typeof setup>>,
      signer: Record<string, unknown>,
    ) => ({
      organizationId: ctx.organization.id,
      documentVersionId: ctx.version.id,
      flowType: SignatureFlowType.PARALLEL,
      signers: [
        {
          email: 'cliente@example.com',
          name: 'Cliente',
          isExternal: true,
          order: 0,
          ...signer,
        },
      ],
      requestedByUserId: ctx.requester.id,
    });

    it('stores the customerId on an external signer', async () => {
      const ctx = await setup();
      const customer = await createCustomer({
        data: {
          organizationId: ctx.organization.id,
          createdByMemberId: ctx.member.id,
        },
      });

      const result = await createSignatureRequestUseCase.execute(
        paramsFor(ctx, { customerId: customer.id }),
      );

      const stored = await signerModel.findByPk(result.signers[0].id);
      expect(stored?.customerId).toBe(customer.id);
      expect(stored?.isExternal).toBe(true);
      expect(stored?.email).toBe('cliente@example.com');
    });

    it('rejects a customer of another organization', async () => {
      const ctx = await setup();
      const other = await setup();
      const customer = await createCustomer({
        data: {
          organizationId: other.organization.id,
          createdByMemberId: other.member.id,
        },
      });

      await expect(
        createSignatureRequestUseCase.execute(
          paramsFor(ctx, { customerId: customer.id }),
        ),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.customerInvalid',
      });
    });

    it('rejects an inactive or unknown customer', async () => {
      const ctx = await setup();
      const inactive = await createCustomer({
        data: {
          organizationId: ctx.organization.id,
          createdByMemberId: ctx.member.id,
          isActive: false,
        },
      });

      await expect(
        createSignatureRequestUseCase.execute(
          paramsFor(ctx, { customerId: inactive.id }),
        ),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.customerInvalid',
      });
      await expect(
        createSignatureRequestUseCase.execute(
          paramsFor(ctx, { customerId: randomUUID() }),
        ),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.customerInvalid',
      });
    });
  });

  describe('Signer language', () => {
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
      return { organization, requester, member, version };
    };

    const paramsFor = (
      ctx: Awaited<ReturnType<typeof setup>>,
      signer: Record<string, unknown>,
    ) => ({
      organizationId: ctx.organization.id,
      documentVersionId: ctx.version.id,
      flowType: SignatureFlowType.PARALLEL,
      signers: [
        {
          email: 'assinante@example.com',
          name: 'Assinante',
          isExternal: true,
          order: 0,
          ...signer,
        },
      ],
      requestedByUserId: ctx.requester.id,
    });

    it('stores the language given for the signer', async () => {
      const ctx = await setup();
      const result = await createSignatureRequestUseCase.execute(
        paramsFor(ctx, { language: 'en' }),
      );
      const stored = await signerModel.findByPk(result.signers[0].id);
      expect(stored?.language).toBe('en');
    });

    it("defaults a client signer to the customer's language", async () => {
      const ctx = await setup();
      const customer = await createCustomer({
        data: {
          organizationId: ctx.organization.id,
          createdByMemberId: ctx.member.id,
          language: 'en',
        },
      });
      const result = await createSignatureRequestUseCase.execute(
        paramsFor(ctx, { customerId: customer.id }),
      );
      const stored = await signerModel.findByPk(result.signers[0].id);
      expect(stored?.language).toBe('en');
    });

    it('prefers the explicit language over the customer language', async () => {
      const ctx = await setup();
      const customer = await createCustomer({
        data: {
          organizationId: ctx.organization.id,
          createdByMemberId: ctx.member.id,
          language: 'en',
        },
      });
      const result = await createSignatureRequestUseCase.execute(
        paramsFor(ctx, { customerId: customer.id, language: 'pt-BR' }),
      );
      const stored = await signerModel.findByPk(result.signers[0].id);
      expect(stored?.language).toBe('pt-BR');
    });

    it('stores null for an external signer without language', async () => {
      const ctx = await setup();
      const result = await createSignatureRequestUseCase.execute(
        paramsFor(ctx, {}),
      );
      const stored = await signerModel.findByPk(result.signers[0].id);
      expect(stored?.language).toBeNull();
    });

    it('rejects an unsupported language through the validation pipe', async () => {
      const outcome = await validateDto(CreateSignatureRequestDto, {
        documentVersionId: randomUUID(),
        flowType: SignatureFlowType.PARALLEL,
        signers: [
          {
            email: 'assinante@example.com',
            name: 'Assinante',
            isExternal: true,
            order: 0,
            language: 'fr',
          },
        ],
      });
      expect(outcome).toEqual({
        ok: false,
        keys: ['validation.invalidLanguage'],
      });
    });

    it('accepts a supported language through the validation pipe', async () => {
      const outcome = await validateDto(CreateSignatureRequestDto, {
        documentVersionId: randomUUID(),
        flowType: SignatureFlowType.PARALLEL,
        signers: [
          {
            email: 'assinante@example.com',
            name: 'Assinante',
            isExternal: true,
            order: 0,
            language: 'en',
          },
        ],
      });
      expect(outcome.ok).toBe(true);
    });
  });
});
