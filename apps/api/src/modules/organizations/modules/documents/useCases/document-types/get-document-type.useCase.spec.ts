import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetDocumentTypeUseCase } from './get-document-type.useCase';
import { Sequelize } from 'sequelize-typescript';
import { DocumentType } from '../../../../../../database/models/document-type.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('GetDocumentTypeUseCase', () => {
  let module: TestingModule;
  let getDocumentTypeUseCase: GetDocumentTypeUseCase;
  let sequelize: Sequelize;
  let documentTypeModel: typeof DocumentType;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GetDocumentTypeUseCase],
    }).compile();

    getDocumentTypeUseCase = module.get<GetDocumentTypeUseCase>(
      GetDocumentTypeUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    documentTypeModel = sequelize.models.DocumentType as typeof DocumentType;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get document type by id', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const documentType = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Test Type',
      });

      const params = {
        id: documentType.id,
        organizationId: organization.id,
      };

      const result = await getDocumentTypeUseCase.execute(params);

      expect(result).toMatchObject({
        id: documentType.id,
        organizationId: organization.id,
        name: 'Test Type',
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
      });
    });

    it('should return complete document type information', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const documentType = await documentTypeModel.create({
        organizationId: organization.id,
        name: 'Contract',
      });

      const params = {
        id: documentType.id,
        organizationId: organization.id,
      };

      const result = await getDocumentTypeUseCase.execute(params);

      expect(result.id).toBe(documentType.id);
      expect(result.name).toBe('Contract');
      expect(result.organizationId).toBe(organization.id);
      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.updatedAt).toBeInstanceOf(Date);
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
        getDocumentTypeUseCase.execute(params),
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
        getDocumentTypeUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documentTypes.notFound',
      });
    });
  });
});
