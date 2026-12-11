import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { DocumentVersionCreatedPublisher } from '../../events/documentVersionCreated.publisher';
import { DocumentCreatedPublisher } from '../../events/documentCreated.publisher';
import { RecalculateDocumentDepartmentsPublisher } from '../../events/recalculate-document-departments.publisher';
import { CreateDocumentUseCase } from './create-document.useCase';
import { Sequelize } from 'sequelize-typescript';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import DocumentDate from '../../../../../../database/models/document-date.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { createOrganizationDepartment } from '../../../../../../../tests/factories/organizationDepartment.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createCustomer } from '../../../../../../../tests/factories/customer.factory';
import { createCustomerAccount } from '../../../../../../../tests/factories/customerAccount.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import {
  generateUniqueOrgName,
  generateUniqueDepartmentName,
} from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('CreateDocumentUseCase', () => {
  let module: TestingModule;
  let createDocumentUseCase: CreateDocumentUseCase;
  let sequelize: Sequelize;
  let documentModel: typeof Document;
  let versionModel: typeof DocumentVersion;
  let documentDateModel: typeof DocumentDate;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CreateDocumentUseCase,
        DocumentVersionCreatedPublisher,
        DocumentCreatedPublisher,
        RecalculateDocumentDepartmentsPublisher,
      ],
    }).compile();

    createDocumentUseCase = module.get<CreateDocumentUseCase>(
      CreateDocumentUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    documentModel = sequelize.models.Document as typeof Document;
    versionModel = sequelize.models.DocumentVersion as typeof DocumentVersion;
    documentDateModel = sequelize.models.DocumentDate as typeof DocumentDate;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create document with minimal data (name only)', async () => {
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

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        createdByUserId: user.id,
      };

      const result = await createDocumentUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        organizationId: organization.id,
        folderId: null,
        name: 'Test Document',
        description: null,
        createdByUserId: user.id,
        departments: [],
      });

      // Verify document was created in database
      const document = await documentModel.findByPk(result.id);
      expect(document).toBeDefined();
      expect(document?.name).toBe('Test Document');
      expect(document?.description).toBeNull();
      expect(document?.folderId).toBeNull();
    });

    it('should create document with description', async () => {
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

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        description: 'Test document description',
        createdByUserId: user.id,
      };

      const result = await createDocumentUseCase.execute(params);

      expect(result.description).toBe('Test document description');

      const document = await documentModel.findByPk(result.id);
      expect(document?.description).toBe('Test document description');
    });

    it('should create document in folder', async () => {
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        folderId: folder.id,
        createdByUserId: user.id,
      };

      const result = await createDocumentUseCase.execute(params);

      expect(result.folderId).toBe(folder.id);

      const document = await documentModel.findByPk(result.id);
      expect(document?.folderId).toBe(folder.id);
    });

    it('should create document with departments', async () => {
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

      const department1 = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department 1'),
        },
        organizationId: organization.id,
      });

      const department2 = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department 2'),
        },
        organizationId: organization.id,
      });

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        departmentIds: [department1.id, department2.id],
        createdByUserId: user.id,
      };

      const result = await createDocumentUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(result.departments.map((d) => d.id)).toContain(department1.id);
      expect(result.departments.map((d) => d.id)).toContain(department2.id);

      // Verify departments were associated
      const document = await documentModel.findByPk(result.id, {
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
          },
        ],
      });
      expect(document?.departments).toHaveLength(2);
    });

    it('should create document with storage file', async () => {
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

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        storageFileId: storageFile.id,
        createdByUserId: user.id,
      };

      const result = await createDocumentUseCase.execute(params);

      // Verify version was created
      const version = await versionModel.findOne({
        where: { documentId: result.id },
      });
      expect(version).toBeDefined();
      expect(version?.versionNumber).toBe(1);
      expect(version?.storageFileId).toBe(storageFile.id);
    });

    it('should create document with dates', async () => {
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

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        dates: [
          { label: 'Start Date', date: '2024-01-01' },
          { label: 'End Date', date: '2024-12-31' },
        ],
        createdByUserId: user.id,
      };

      const result = await createDocumentUseCase.execute(params);

      // Verify dates were created
      const dates = await documentDateModel.findAll({
        where: { documentId: result.id },
      });
      expect(dates).toHaveLength(2);
      expect(dates.map((d) => d.label)).toContain('Start Date');
      expect(dates.map((d) => d.label)).toContain('End Date');
      expect(dates.map((d) => d.date)).toContain('2024-01-01');
      expect(dates.map((d) => d.date)).toContain('2024-12-31');
    });

    it('should create document with all fields', async () => {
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

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      // Note: OCR scheduling is not tested in this test to avoid external dependencies

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        description: 'Test document description',
        folderId: folder.id,
        departmentIds: [department.id],
        storageFileId: storageFile.id,
        dates: [{ label: 'Important Date', date: '2024-06-15' }],
        createdByUserId: user.id,
      };

      const result = await createDocumentUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        organizationId: organization.id,
        folderId: folder.id,
        name: 'Test Document',
        description: 'Test document description',
        createdByUserId: user.id,
        departments: [{ id: department.id, name: department.name }],
      });

      // Verify all associations were created
      const document = await documentModel.findByPk(result.id, {
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
          },
        ],
      });

      expect(document?.departments).toHaveLength(1);
      expect(document?.departments[0].id).toBe(department.id);

      // Verify version was created
      const version = await versionModel.findOne({
        where: { documentId: result.id },
      });
      expect(version).toBeDefined();

      // Verify date was created
      const dates = await documentDateModel.findAll({
        where: { documentId: result.id },
      });
      expect(dates).toHaveLength(1);
      expect(dates[0].label).toBe('Important Date');
      expect(dates[0].date).toBe('2024-06-15');
    });

    it('attributes the document and its first version to a portal account, without a member', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const customer = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Cliente',
          createdByMemberId: member.id,
        },
      });
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
      });
      const storageFile = await createStorageFile({
        data: { organizationId: organization.id },
      });
      const created = jest.spyOn(
        module.get(DocumentCreatedPublisher),
        'execute',
      );

      const result = await createDocumentUseCase.execute({
        organizationId: organization.id,
        name: 'Enviado pelo cliente',
        storageFileId: storageFile.id,
        createdByCustomerAccountId: account.id,
      });

      expect(result).toMatchObject({
        createdByUserId: null,
        createdByCustomerAccountId: account.id,
        versionId: expect.any(String),
      });
      const document = await documentModel.findByPk(result.id);
      expect(document).toMatchObject({
        createdByUserId: null,
        createdByCustomerAccountId: account.id,
      });
      const version = await versionModel.findByPk(result.versionId!);
      expect(version).toMatchObject({
        uploadedByUserId: null,
        uploadedByCustomerAccountId: account.id,
      });
      expect(created).toHaveBeenCalledWith(
        expect.objectContaining({ createdByUserId: null }),
        expect.anything(),
      );
      created.mockRestore();
    });

    it('needs exactly one creator', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      await expect(
        createDocumentUseCase.execute({
          organizationId: organization.id,
          name: 'Sem criador',
        } as any),
      ).rejects.toThrow('exactly one creator');
      await expect(
        createDocumentUseCase.execute({
          organizationId: organization.id,
          name: 'Dois criadores',
          createdByUserId: randomUUID(),
          createdByCustomerAccountId: randomUUID(),
        } as any),
      ).rejects.toThrow('exactly one creator');
    });

    it('should work with transaction', async () => {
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

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        };

        const result = await createDocumentUseCase.execute(params, transaction);

        expect(result).toBeDefined();
        expect(result.name).toBe('Test Document');

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Failure Cases', () => {
    it("rejects another organization's storage file (it would be served and later deleted through this org)", async () => {
      const [orgA, orgB] = await Promise.all([
        createOrganization({ data: { name: generateUniqueOrgName() } }),
        createOrganization({ data: { name: generateUniqueOrgName() } }),
      ]);
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      await createOrganizationMember({
        data: { organizationId: orgA.id, userId: user.id },
      });
      const foreignFile = await createStorageFile({
        data: { organizationId: orgB.id, uploadedBy: user.id },
      });

      await expect(
        createDocumentUseCase.execute({
          organizationId: orgA.id,
          name: 'Borrowed file',
          createdByUserId: user.id,
          storageFileId: foreignFile.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.fileNotFound',
      });

      expect(
        await versionModel.count({ where: { storageFileId: foreignFile.id } }),
      ).toBe(0);
    });

    it('should throw error when storage file not found', async () => {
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

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        storageFileId: randomUUID(),
        createdByUserId: user.id,
      };

      await expect(createDocumentUseCase.execute(params)).rejects.toMatchObject(
        { status: 404, code: 'errors.documents.fileNotFound' },
      );
    });

    it('should throw error when folder not found', async () => {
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

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        folderId: randomUUID(),
        createdByUserId: user.id,
      };

      await expect(createDocumentUseCase.execute(params)).rejects.toMatchObject(
        { status: 404, code: 'errors.documents.folderNotFound' },
      );
    });

    it('should throw error when folder in different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user.id,
        },
      });

      const folder = await createDocumentFolder({
        data: {
          organizationId: organization2.id,
          name: 'Test Folder',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization1.id,
        name: 'Test Document',
        folderId: folder.id,
        createdByUserId: user.id,
      };

      await expect(createDocumentUseCase.execute(params)).rejects.toMatchObject(
        { status: 404, code: 'errors.documents.folderNotFound' },
      );
    });

    it('should throw error when invalid department IDs', async () => {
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

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        departmentIds: [randomUUID(), randomUUID()],
        createdByUserId: user.id,
      };

      await expect(createDocumentUseCase.execute(params)).rejects.toMatchObject(
        { status: 400, code: 'errors.documents.invalidDepartments' },
      );
    });

    it('should throw error when some departments not found', async () => {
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

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        departmentIds: [department.id, randomUUID()],
        createdByUserId: user.id,
      };

      await expect(createDocumentUseCase.execute(params)).rejects.toMatchObject(
        { status: 400, code: 'errors.documents.invalidDepartments' },
      );
    });
  });

  describe('Edge Cases', () => {
    it('should create with empty departments array', async () => {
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

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        departmentIds: [],
        createdByUserId: user.id,
      };

      const result = await createDocumentUseCase.execute(params);

      expect(result.departments).toHaveLength(0);
    });

    it('should create with duplicate department IDs', async () => {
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

      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        departmentIds: [department.id, department.id],
        createdByUserId: user.id,
      };

      // Should throw error for duplicate department IDs
      await expect(createDocumentUseCase.execute(params)).rejects.toMatchObject(
        { status: 400, code: 'errors.documents.invalidDepartments' },
      );
    });

    it('should create with multiple dates', async () => {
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

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        dates: [
          { label: 'Start Date', date: '2024-01-01' },
          { label: 'Milestone 1', date: '2024-03-15' },
          { label: 'Milestone 2', date: '2024-06-30' },
          { label: 'End Date', date: '2024-12-31' },
        ],
        createdByUserId: user.id,
      };

      const result = await createDocumentUseCase.execute(params);

      // No ORDER BY means Postgres may return rows in any order.
      const dates = await documentDateModel.findAll({
        where: { documentId: result.id },
        order: [['date', 'ASC']],
      });
      expect(dates).toHaveLength(4);
      expect(dates.map((d) => d.label)).toEqual([
        'Start Date',
        'Milestone 1',
        'Milestone 2',
        'End Date',
      ]);
    });

    it('should create document with storage file without OCR', async () => {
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

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const params = {
        organizationId: organization.id,
        name: 'Test Document',
        storageFileId: storageFile.id,
        createdByUserId: user.id,
      };

      const result = await createDocumentUseCase.execute(params);

      // Verify version was created
      const version = await versionModel.findOne({
        where: { documentId: result.id },
      });
      expect(version).toBeDefined();
      expect(version?.versionNumber).toBe(1);
      expect(version?.storageFileId).toBe(storageFile.id);
    });
  });
});
