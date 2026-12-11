import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { UpdateDocumentTypeUseCase } from './update-document-type.useCase';
import { Sequelize } from 'sequelize-typescript';
import { DocumentType } from '../../../../../../database/models/document-type.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('UpdateDocumentTypeUseCase', () => {
  let module: TestingModule;
  let updateDocumentTypeUseCase: UpdateDocumentTypeUseCase;
  let sequelize: Sequelize;
  let documentTypeModel: typeof DocumentType;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [UpdateDocumentTypeUseCase],
    }).compile();

    updateDocumentTypeUseCase = module.get<UpdateDocumentTypeUseCase>(
      UpdateDocumentTypeUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    documentTypeModel = sequelize.models.DocumentType as typeof DocumentType;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update document type name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const documentType = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Old Name',
      });

      const params = {
        id: documentType.id,
        organizationId: organization.id,
        name: 'New Name',
      };

      const result = await updateDocumentTypeUseCase.execute(params);

      expect(result.name).toBe('New Name');
      expect(result.id).toBe(documentType.id);

      const updated = await documentTypeModel.findByPk(documentType.id);
      expect(updated?.name).toBe('New Name');
    });

    it('should trim whitespace from new name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const documentType = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Original',
      });

      const params = {
        id: documentType.id,
        organizationId: organization.id,
        name: '  Updated Name  ',
      };

      const result = await updateDocumentTypeUseCase.execute(params);

      expect(result.name).toBe('Updated Name');
    });

    it('should not throw error if name unchanged', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const documentType = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Same Name',
      });

      const params = {
        id: documentType.id,
        organizationId: organization.id,
        name: 'Same Name',
      };

      const result = await updateDocumentTypeUseCase.execute(params);

      expect(result.name).toBe('Same Name');
    });

    it('should allow updating with only whitespace changes', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const documentType = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Test Name',
      });

      const params = {
        id: documentType.id,
        organizationId: organization.id,
        name: '  Test Name  ',
      };

      // Should not throw since trimmed name is the same
      const result = await updateDocumentTypeUseCase.execute(params);
      expect(result.name).toBe('Test Name');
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
        name: 'New Name',
      };

      await expect(
        updateDocumentTypeUseCase.execute(params),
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
        name: 'Updated',
      };

      await expect(
        updateDocumentTypeUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documentTypes.notFound',
      });
    });

    it('should throw ConflictException if new name already exists in organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const documentType1 = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Type 1',
      });

      await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Type 2',
      });

      const params = {
        id: documentType1.id,
        organizationId: organization.id,
        name: 'Type 2', // Already exists
      };

      await expect(
        updateDocumentTypeUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 409,
        code: 'errors.documentTypes.nameConflict',
      });
    });

    it('should allow updating to same name in different organization', async () => {
      const org1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const org2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await documentTypeModel.create({
        organizationId: org1.id,
        name: 'Shared Name',
      });

      const documentType2 = await documentTypeModel.create({
        organizationId: org2.id,
        name: 'Original',
      });

      const params = {
        id: documentType2.id,
        organizationId: org2.id,
        name: 'Shared Name', // Exists in org1 but not org2
      };

      const result = await updateDocumentTypeUseCase.execute(params);
      expect(result.name).toBe('Shared Name');
    });
  });
});
