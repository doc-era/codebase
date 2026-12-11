import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { AssignDocumentTypesUseCase } from './assign-document-types.useCase';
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

describe('AssignDocumentTypesUseCase', () => {
  let module: TestingModule;
  let assignDocumentTypesUseCase: AssignDocumentTypesUseCase;
  let sequelize: Sequelize;
  let documentTypeModel: typeof DocumentType;
  let documentDocumentTypeModel: typeof DocumentDocumentType;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [AssignDocumentTypesUseCase],
    }).compile();

    assignDocumentTypesUseCase = module.get<AssignDocumentTypesUseCase>(
      AssignDocumentTypesUseCase,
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
    it('should assign document types to document', async () => {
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

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        documentTypeIds: [type1.id, type2.id],
        assignedByMemberId: member.id,
      };

      const result = await assignDocumentTypesUseCase.execute(params);

      expect(result.success).toBe(true);
      expect(result.assignedTypes).toHaveLength(2);
      expect(result.assignedTypes.map((t) => t.name)).toContain('Type 1');
      expect(result.assignedTypes.map((t) => t.name)).toContain('Type 2');

      // Verify assignments in database
      const assignments = await documentDocumentTypeModel.findAll({
        where: { documentId: document.id },
      });
      expect(assignments).toHaveLength(2);
    });

    it('should replace existing assignments', async () => {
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

      // First assignment
      await assignDocumentTypesUseCase.execute({
        organizationId: organization.id,
        documentId: document.id,
        documentTypeIds: [type1.id],
        assignedByMemberId: member.id,
      });

      // Verify first assignment
      let assignments = await documentDocumentTypeModel.findAll({
        where: { documentId: document.id },
      });
      expect(assignments).toHaveLength(1);

      // Replace with different assignment
      await assignDocumentTypesUseCase.execute({
        organizationId: organization.id,
        documentId: document.id,
        documentTypeIds: [type2.id],
        assignedByMemberId: member.id,
      });

      // Verify only new assignment exists
      assignments = await documentDocumentTypeModel.findAll({
        where: { documentId: document.id },
      });
      expect(assignments).toHaveLength(1);
      expect(assignments[0].documentTypeId).toBe(type2.id);
    });

    it('should allow removing all assignments by passing empty array', async () => {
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

      // First assign
      await assignDocumentTypesUseCase.execute({
        organizationId: organization.id,
        documentId: document.id,
        documentTypeIds: [type1.id],
        assignedByMemberId: member.id,
      });

      // Remove all
      const result = await assignDocumentTypesUseCase.execute({
        organizationId: organization.id,
        documentId: document.id,
        documentTypeIds: [],
        assignedByMemberId: member.id,
      });

      expect(result.success).toBe(true);
      expect(result.assignedTypes).toHaveLength(0);

      // Verify no assignments exist
      const assignments = await documentDocumentTypeModel.findAll({
        where: { documentId: document.id },
      });
      expect(assignments).toHaveLength(0);
    });

    it('should store assignment metadata', async () => {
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

      const beforeAssignment = new Date();

      await assignDocumentTypesUseCase.execute({
        organizationId: organization.id,
        documentId: document.id,
        documentTypeIds: [type1.id],
        assignedByMemberId: member.id,
      });

      const assignment = await documentDocumentTypeModel.findOne({
        where: { documentId: document.id },
      });

      expect(assignment).not.toBeNull();
      expect(assignment?.assignedByMemberId).toBe(member.id);
      expect(assignment?.assignedAt).toBeInstanceOf(Date);
      expect(assignment?.assignedAt.getTime()).toBeGreaterThanOrEqual(
        beforeAssignment.getTime(),
      );
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException if document does not exist', async () => {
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

      const type1 = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Type 1',
      });

      const params = {
        organizationId: organization.id,
        documentId: randomUUID(),
        documentTypeIds: [type1.id],
        assignedByMemberId: member.id,
      };

      await expect(
        assignDocumentTypesUseCase.execute(params),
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

      const member = await createOrganizationMember({
        data: {
          organizationId: org1.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: org1.id,
          createdByUserId: user.id,
          name: 'Test Doc',
        },
      });

      const type1 = await documentTypeModel.create({
        organizationId: org2.id,
        name: 'Type 1',
      });

      const params = {
        organizationId: org2.id,
        documentId: document.id,
        documentTypeIds: [type1.id],
        assignedByMemberId: member.id,
      };

      await expect(
        assignDocumentTypesUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });

    it('should throw BadRequestException if some document types do not exist', async () => {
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

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        documentTypeIds: [type1.id, randomUUID()],
        assignedByMemberId: member.id,
      };

      await expect(
        assignDocumentTypesUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.documents.invalidDocumentTypes',
      });
    });

    it('should throw BadRequestException if types belong to different organization', async () => {
      const org1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const org2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: org1.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: org1.id,
          createdByUserId: user.id,
          name: 'Test Doc',
        },
      });

      const type1 = await documentTypeModel.create({
        organizationId: org1.id,
        name: 'Type 1',
      });

      const type2 = await documentTypeModel.create({
        organizationId: org2.id,
        name: 'Type 2',
      });

      const params = {
        organizationId: org1.id,
        documentId: document.id,
        documentTypeIds: [type1.id, type2.id],
        assignedByMemberId: member.id,
      };

      await expect(
        assignDocumentTypesUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.documents.invalidDocumentTypes',
      });
    });
  });
});
