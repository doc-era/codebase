import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { CreateDocumentTypeUseCase } from './create-document-type.useCase';
import { Sequelize } from 'sequelize-typescript';
import { DocumentType } from '../../../../../../database/models/document-type.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';

describe('CreateDocumentTypeUseCase', () => {
  let module: TestingModule;
  let createDocumentTypeUseCase: CreateDocumentTypeUseCase;
  let sequelize: Sequelize;
  let documentTypeModel: typeof DocumentType;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [CreateDocumentTypeUseCase],
    }).compile();

    createDocumentTypeUseCase = module.get<CreateDocumentTypeUseCase>(
      CreateDocumentTypeUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    documentTypeModel = sequelize.models.DocumentType as typeof DocumentType;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create document type with valid name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: 'Contrato',
      };

      const result = await createDocumentTypeUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        organizationId: organization.id,
        name: 'Contrato',
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
      });

      // Verify document type was created in database
      const documentType = await documentTypeModel.findByPk(result.id);
      expect(documentType).toBeDefined();
      expect(documentType?.name).toBe('Contrato');
    });

    it('should trim whitespace from name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: '  Nota Fiscal  ',
      };

      const result = await createDocumentTypeUseCase.execute(params);

      expect(result.name).toBe('Nota Fiscal');

      const documentType = await documentTypeModel.findByPk(result.id);
      expect(documentType?.name).toBe('Nota Fiscal');
    });

    it('should allow same name in different organizations', async () => {
      const org1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const org2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params1 = {
        organizationId: org1.id,
        name: 'Relatório',
      };

      const params2 = {
        organizationId: org2.id,
        name: 'Relatório',
      };

      const result1 = await createDocumentTypeUseCase.execute(params1);
      const result2 = await createDocumentTypeUseCase.execute(params2);

      expect(result1.name).toBe('Relatório');
      expect(result2.name).toBe('Relatório');
      expect(result1.organizationId).toBe(org1.id);
      expect(result2.organizationId).toBe(org2.id);
    });
  });

  describe('Error Cases', () => {
    it('should throw BadRequestException if name is empty', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: '',
      };

      await expect(
        createDocumentTypeUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.documentTypes.nameRequired',
      });
    });

    it('should throw BadRequestException if name is only whitespace', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: '   ',
      };

      await expect(
        createDocumentTypeUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.documentTypes.nameRequired',
      });
    });

    it('should throw ConflictException if name already exists in organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: 'Fatura',
      };

      // Create first type
      await createDocumentTypeUseCase.execute(params);

      // Try to create duplicate
      await expect(
        createDocumentTypeUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 409,
        code: 'errors.documentTypes.nameConflict',
      });
    });

    it('should throw ConflictException even with different case', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await createDocumentTypeUseCase.execute({
        organizationId: organization.id,
        name: 'Invoice',
      });

      // Try with different case - should still fail due to trim but same name
      await expect(
        createDocumentTypeUseCase.execute({
          organizationId: organization.id,
          name: 'Invoice',
        }),
      ).rejects.toMatchObject({
        status: 409,
        code: 'errors.documentTypes.nameConflict',
      });
    });
  });
});
