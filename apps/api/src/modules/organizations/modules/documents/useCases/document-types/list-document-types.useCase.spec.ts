import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { ListDocumentTypesUseCase } from './list-document-types.useCase';
import { Sequelize } from 'sequelize-typescript';
import { DocumentType } from '../../../../../../database/models/document-type.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';

describe('ListDocumentTypesUseCase', () => {
  let module: TestingModule;
  let listDocumentTypesUseCase: ListDocumentTypesUseCase;
  let sequelize: Sequelize;
  let documentTypeModel: typeof DocumentType;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListDocumentTypesUseCase],
    }).compile();

    listDocumentTypesUseCase = module.get<ListDocumentTypesUseCase>(
      ListDocumentTypesUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    documentTypeModel = sequelize.models.DocumentType as typeof DocumentType;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all document types for an organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Type A',
      });
      await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Type B',
      });
      await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Type C',
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listDocumentTypesUseCase.execute(params);

      expect(result.documentTypes).toHaveLength(3);
      expect(result.pagination.total).toBe(3);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.totalPages).toBe(1);
    });

    it('should return empty array if no document types exist', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listDocumentTypesUseCase.execute(params);

      expect(result.documentTypes).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
    });

    it('should filter by search query', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Contract Agreement',
      });
      await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Invoice',
      });
      await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Contract Addendum',
      });

      const params = {
        organizationId: organization.id,
        search: 'Contract',
      };

      const result = await listDocumentTypesUseCase.execute(params);

      expect(result.documentTypes).toHaveLength(2);
      expect(
        result.documentTypes.every((type) => type.name.includes('Contract')),
      ).toBe(true);
    });

    it('should be case insensitive in search', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Invoice',
      });
      await documentTypeModel.create({
        organizationId: organization.id,
        name: 'CONTRACT',
      });

      const params = {
        organizationId: organization.id,
        search: 'invoice',
      };

      const result = await listDocumentTypesUseCase.execute(params);

      expect(result.documentTypes).toHaveLength(1);
      expect(result.documentTypes[0].name).toBe('Invoice');
    });

    it('should support pagination', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      // Create 15 types
      for (let i = 1; i <= 15; i++) {
        await documentTypeModel.create({
          organizationId: organization.id,
          name: `Type ${i.toString().padStart(2, '0')}`,
        });
      }

      // Page 1
      const page1Result = await listDocumentTypesUseCase.execute({
        organizationId: organization.id,
        page: 1,
        limit: 10,
      });

      expect(page1Result.documentTypes).toHaveLength(10);
      expect(page1Result.pagination.page).toBe(1);
      expect(page1Result.pagination.total).toBe(15);
      expect(page1Result.pagination.totalPages).toBe(2);

      // Page 2
      const page2Result = await listDocumentTypesUseCase.execute({
        organizationId: organization.id,
        page: 2,
        limit: 10,
      });

      expect(page2Result.documentTypes).toHaveLength(5);
      expect(page2Result.pagination.page).toBe(2);
      expect(page2Result.pagination.total).toBe(15);
    });

    it('should sort results alphabetically by name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Zebra',
      });
      await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Alpha',
      });
      await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Beta',
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listDocumentTypesUseCase.execute(params);

      expect(result.documentTypes[0].name).toBe('Alpha');
      expect(result.documentTypes[1].name).toBe('Beta');
      expect(result.documentTypes[2].name).toBe('Zebra');
    });

    it('should only return types from specified organization', async () => {
      const org1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const org2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await documentTypeModel.create({
        organizationId: org1.id,
        name: 'Org1 Type',
      });
      await documentTypeModel.create({
        organizationId: org2.id,
        name: 'Org2 Type',
      });

      const params = {
        organizationId: org1.id,
      };

      const result = await listDocumentTypesUseCase.execute(params);

      expect(result.documentTypes).toHaveLength(1);
      expect(result.documentTypes[0].name).toBe('Org1 Type');
    });
  });
});
