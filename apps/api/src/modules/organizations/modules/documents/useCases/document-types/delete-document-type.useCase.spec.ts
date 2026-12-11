import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { DeleteDocumentTypeUseCase } from './delete-document-type.useCase';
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

describe('DeleteDocumentTypeUseCase', () => {
  let module: TestingModule;
  let deleteDocumentTypeUseCase: DeleteDocumentTypeUseCase;
  let sequelize: Sequelize;
  let documentTypeModel: typeof DocumentType;
  let documentDocumentTypeModel: typeof DocumentDocumentType;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [DeleteDocumentTypeUseCase],
    }).compile();

    deleteDocumentTypeUseCase = module.get<DeleteDocumentTypeUseCase>(
      DeleteDocumentTypeUseCase,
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
    it('should delete document type', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const documentType = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'To Delete',
      });

      const params = {
        id: documentType.id,
        organizationId: organization.id,
      };

      const result = await deleteDocumentTypeUseCase.execute(params);

      expect(result.success).toBe(true);

      const deleted = await documentTypeModel.findByPk(documentType.id);
      expect(deleted).toBeNull();
    });

    it('should CASCADE delete document type assignments', async () => {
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

      const documentType = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'With Assignments',
      });

      // Create assignment
      const assignment = await documentDocumentTypeModel.create({
        documentId: document.id,
        documentTypeId: documentType.id,
        assignedAt: new Date(),
        assignedByMemberId: member.id,
      });

      const params = {
        id: documentType.id,
        organizationId: organization.id,
      };

      await deleteDocumentTypeUseCase.execute(params);

      // Verify type is deleted
      const deletedType = await documentTypeModel.findByPk(documentType.id);
      expect(deletedType).toBeNull();

      // Verify assignment was also deleted via CASCADE
      const deletedAssignment = await documentDocumentTypeModel.findByPk(
        assignment.id,
      );
      expect(deletedAssignment).toBeNull();
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException if document type does not exist', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        id: randomUUID(),
        organizationId: organization.id,
      };

      await expect(
        deleteDocumentTypeUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documentTypes.notFound',
      });
    });

    it('should throw NotFoundException if document type belongs to different organization', async () => {
      const org1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const org2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const documentType = await documentTypeModel.create({
        organizationId: org1.id,
        name: 'Type 1',
      });

      const params = {
        id: documentType.id,
        organizationId: org2.id,
      };

      await expect(
        deleteDocumentTypeUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documentTypes.notFound',
      });

      // Verify it was not deleted
      const stillExists = await documentTypeModel.findByPk(documentType.id);
      expect(stillExists).not.toBeNull();
    });
  });
});
