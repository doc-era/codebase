import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { ListDocumentTypesByDocumentUseCase } from './list-document-types-by-document.useCase';
import { Sequelize } from 'sequelize-typescript';
import { DocumentType } from '../../../../../../database/models/document-type.model';
import { DocumentDocumentType } from '../../../../../../database/models/document-document-type.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('ListDocumentTypesByDocumentUseCase', () => {
  let module: TestingModule;
  let listDocumentTypesByDocumentUseCase: ListDocumentTypesByDocumentUseCase;
  let sequelize: Sequelize;
  let documentTypeModel: typeof DocumentType;
  let documentDocumentTypeModel: typeof DocumentDocumentType;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListDocumentTypesByDocumentUseCase],
    }).compile();

    listDocumentTypesByDocumentUseCase =
      module.get<ListDocumentTypesByDocumentUseCase>(
        ListDocumentTypesByDocumentUseCase,
      );
    sequelize = module.get<Sequelize>(Sequelize);
    documentTypeModel = sequelize.models.DocumentType as typeof DocumentType;
    documentDocumentTypeModel = sequelize.models
      .DocumentDocumentType as typeof DocumentDocumentType;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list document types assigned to a document', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: user.id,
          name: 'Test Doc',
        },
      });

      const type1 = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Type 1',
      });

      const type2 = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Type 2',
      });

      await documentDocumentTypeModel.create({
        documentId: document.id,
        documentTypeId: type1.id,
        assignedAt: new Date(),
        assignedByMemberId: member.id,
      });

      await documentDocumentTypeModel.create({
        documentId: document.id,
        documentTypeId: type2.id,
        assignedAt: new Date(),
        assignedByMemberId: member.id,
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listDocumentTypesByDocumentUseCase.execute(params);

      expect(result.documentTypes).toHaveLength(2);
      expect(result.documentTypes[0].documentType.name).toBeDefined();
      expect(result.documentTypes[0].assignedByMember.name).toBeDefined();
    });

    it('should return empty array if no types assigned', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: user.id,
          name: 'Test Doc',
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listDocumentTypesByDocumentUseCase.execute(params);

      expect(result.documentTypes).toHaveLength(0);
    });

    it('should include assignment metadata', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'John',
          lastName: 'Doe',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: user.id,
          name: 'Test Doc',
        },
      });

      const type1 = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Contract',
      });

      const assignedAt = new Date();

      await documentDocumentTypeModel.create({
        documentId: document.id,
        documentTypeId: type1.id,
        assignedAt,
        assignedByMemberId: member.id,
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listDocumentTypesByDocumentUseCase.execute(params);

      expect(result.documentTypes[0]).toMatchObject({
        documentId: document.id,
        documentTypeId: type1.id,
        assignedByMember: {
          id: member.id,
          name: 'John Doe',
        },
        documentType: {
          id: type1.id,
          name: 'Contract',
        },
      });
      expect(result.documentTypes[0].assignedAt).toBeInstanceOf(Date);
    });

    it('should order results by assignedAt DESC (most recent first)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          createdByUserId: user.id,
          name: 'Test Doc',
        },
      });

      const type1 = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Old Type',
      });

      const type2 = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'New Type',
      });

      // Assign type1 first
      await documentDocumentTypeModel.create({
        documentId: document.id,
        documentTypeId: type1.id,
        assignedAt: new Date(Date.now() - 1000 * 60 * 60), // 1 hour ago
        assignedByMemberId: member.id,
      });

      // Assign type2 later
      await documentDocumentTypeModel.create({
        documentId: document.id,
        documentTypeId: type2.id,
        assignedAt: new Date(), // Now
        assignedByMemberId: member.id,
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listDocumentTypesByDocumentUseCase.execute(params);

      // Most recent should be first
      expect(result.documentTypes[0].documentType.name).toBe('New Type');
      expect(result.documentTypes[1].documentType.name).toBe('Old Type');
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException if document does not exist', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        documentId: randomUUID(),
      };

      await expect(
        listDocumentTypesByDocumentUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });

    it('should throw NotFoundException if document belongs to different organization', async () => {
      const org1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const org2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: org1.id,
          createdByUserId: user.id,
          name: 'Test Doc',
        },
      });

      const params = {
        organizationId: org2.id,
        documentId: document.id,
      };

      await expect(
        listDocumentTypesByDocumentUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });
  });
});
