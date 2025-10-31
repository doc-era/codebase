import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { UpdateDocumentUseCase } from './update-document.useCase';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';
import { Sequelize } from 'sequelize-typescript';
import Document from '../../../../../../database/models/document.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createOrganizationDepartment } from '../../../../../../../tests/factories/organizationDepartment.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createDocumentDepartment } from '../../../../../../../tests/factories/documentDepartment.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import {
  generateUniqueOrgName,
  generateUniqueDepartmentName,
} from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';
import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { MockEventsModule } from '../../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../../events/events.module';

describe('UpdateDocumentUseCase', () => {
  let module: TestingModule;
  let updateDocumentUseCase: UpdateDocumentUseCase;
  let sequelize: Sequelize;
  let documentModel: typeof Document;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    updateDocumentUseCase = module.get<UpdateDocumentUseCase>(
      UpdateDocumentUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    documentModel = sequelize.models.Document as typeof Document;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update name only', async () => {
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
          name: 'Original Name',
          description: 'Original Description',
          createdByUserId: user.id,
        },
      });

      // Mock CheckDocumentAccessUseCase to return access
      const checkDocumentAccessUseCase = module.get(CheckDocumentAccessUseCase);
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
        name: 'Updated Name',
      };

      const result = await updateDocumentUseCase.execute(params);

      expect(result.name).toBe('Updated Name');
      expect(result.description).toBe('Original Description'); // Should not change

      // Verify document was updated in database
      const updatedDocument = await documentModel.findByPk(document.id);
      expect(updatedDocument?.name).toBe('Updated Name');
      expect(updatedDocument?.description).toBe('Original Description');
    });

    it('should update description only', async () => {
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
          name: 'Original Name',
          description: 'Original Description',
          createdByUserId: user.id,
        },
      });

      // Mock CheckDocumentAccessUseCase to return access
      const checkDocumentAccessUseCase = module.get(CheckDocumentAccessUseCase);
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
        description: 'Updated Description',
      };

      const result = await updateDocumentUseCase.execute(params);

      expect(result.name).toBe('Original Name'); // Should not change
      expect(result.description).toBe('Updated Description');

      // Verify document was updated in database
      const updatedDocument = await documentModel.findByPk(document.id);
      expect(updatedDocument?.name).toBe('Original Name');
      expect(updatedDocument?.description).toBe('Updated Description');
    });

    it('should update both name and description', async () => {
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
          name: 'Original Name',
          description: 'Original Description',
          createdByUserId: user.id,
        },
      });

      // Mock CheckDocumentAccessUseCase to return access
      const checkDocumentAccessUseCase = module.get(CheckDocumentAccessUseCase);
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
        name: 'Updated Name',
        description: 'Updated Description',
      };

      const result = await updateDocumentUseCase.execute(params);

      expect(result.name).toBe('Updated Name');
      expect(result.description).toBe('Updated Description');

      // Verify document was updated in database
      const updatedDocument = await documentModel.findByPk(document.id);
      expect(updatedDocument?.name).toBe('Updated Name');
      expect(updatedDocument?.description).toBe('Updated Description');
    });

    it('should add departments to document without departments', async () => {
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
          name: 'Test Document',
          createdByUserId: user.id,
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

      // Mock CheckDocumentAccessUseCase to return access
      const checkDocumentAccessUseCase = module.get(CheckDocumentAccessUseCase);
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
        departmentIds: [department1.id, department2.id],
      };

      const result = await updateDocumentUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(result.departments.map((d) => d.id)).toContain(department1.id);
      expect(result.departments.map((d) => d.id)).toContain(department2.id);

      // Verify departments were associated
      const updatedDocument = await documentModel.findByPk(document.id, {
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
          },
        ],
      });
      expect(updatedDocument?.departments).toHaveLength(2);
    });

    it('should replace existing departments', async () => {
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

      const department3 = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department 3'),
        },
        organizationId: organization.id,
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      // Add initial departments
      await createDocumentDepartment({
        data: {
          documentId: document.id,
          departmentId: department1.id,
        },
      });

      await createDocumentDepartment({
        data: {
          documentId: document.id,
          departmentId: department2.id,
        },
      });

      // Mock CheckDocumentAccessUseCase to return access
      const checkDocumentAccessUseCase = module.get(CheckDocumentAccessUseCase);
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
        departmentIds: [department3.id],
      };

      const result = await updateDocumentUseCase.execute(params);

      expect(result.departments).toHaveLength(1);
      expect(result.departments[0].id).toBe(department3.id);

      // Verify departments were replaced
      const updatedDocument = await documentModel.findByPk(document.id, {
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
          },
        ],
      });
      expect(updatedDocument?.departments).toHaveLength(1);
      expect(updatedDocument?.departments[0].id).toBe(department3.id);
    });

    it('should remove all departments (empty array)', async () => {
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      // Add initial department
      await createDocumentDepartment({
        data: {
          documentId: document.id,
          departmentId: department.id,
        },
      });

      // Mock CheckDocumentAccessUseCase to return access
      const checkDocumentAccessUseCase = module.get(CheckDocumentAccessUseCase);
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
        departmentIds: [],
      };

      const result = await updateDocumentUseCase.execute(params);

      expect(result.departments).toHaveLength(0);

      // Verify departments were removed
      const updatedDocument = await documentModel.findByPk(document.id, {
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
          },
        ],
      });
      expect(updatedDocument?.departments).toHaveLength(0);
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Original Name',
          createdByUserId: user.id,
        },
      });

      // Mock CheckDocumentAccessUseCase to return access
      const checkDocumentAccessUseCase = module.get(CheckDocumentAccessUseCase);
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          documentId: document.id,
          organizationId: organization.id,
          userId: user.id,
          name: 'Updated Name',
        };

        const result = await updateDocumentUseCase.execute(params, transaction);

        expect(result.name).toBe('Updated Name');

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when document not found', async () => {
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
        documentId: randomUUID(),
        organizationId: organization.id,
        userId: user.id,
        name: 'Updated Name',
      };

      await expect(updateDocumentUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw error when document in different organization', async () => {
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

      const document = await createDocument({
        data: {
          organizationId: organization2.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization1.id,
        userId: user.id,
        name: 'Updated Name',
      };

      await expect(updateDocumentUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw error when user has no access', async () => {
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
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      // Mock CheckDocumentAccessUseCase to return no access
      const checkDocumentAccessUseCase = module.get(CheckDocumentAccessUseCase);
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: false,
        reason: 'No access',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
        name: 'Updated Name',
      };

      await expect(updateDocumentUseCase.execute(params)).rejects.toThrow(
        ForbiddenException,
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      // Mock CheckDocumentAccessUseCase to return access
      const checkDocumentAccessUseCase = module.get(CheckDocumentAccessUseCase);
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
        departmentIds: [randomUUID(), randomUUID()],
      };

      await expect(updateDocumentUseCase.execute(params)).rejects.toThrow(
        BadRequestException,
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      // Mock CheckDocumentAccessUseCase to return access
      const checkDocumentAccessUseCase = module.get(CheckDocumentAccessUseCase);
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
        departmentIds: [department.id, randomUUID()],
      };

      await expect(updateDocumentUseCase.execute(params)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('Edge Cases', () => {
    it('should not change fields when undefined', async () => {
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
          name: 'Original Name',
          description: 'Original Description',
          createdByUserId: user.id,
        },
      });

      // Mock CheckDocumentAccessUseCase to return access
      const checkDocumentAccessUseCase = module.get(CheckDocumentAccessUseCase);
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
        // No name or description provided
      };

      const result = await updateDocumentUseCase.execute(params);

      expect(result.name).toBe('Original Name');
      expect(result.description).toBe('Original Description');

      // Verify document was not changed in database
      const updatedDocument = await documentModel.findByPk(document.id);
      expect(updatedDocument?.name).toBe('Original Name');
      expect(updatedDocument?.description).toBe('Original Description');
    });

    it('should handle update with same values', async () => {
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
          name: 'Test Document',
          description: 'Test Description',
          createdByUserId: user.id,
        },
      });

      // Mock CheckDocumentAccessUseCase to return access
      const checkDocumentAccessUseCase = module.get(CheckDocumentAccessUseCase);
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
        name: 'Test Document', // Same name
        description: 'Test Description', // Same description
      };

      const result = await updateDocumentUseCase.execute(params);

      expect(result.name).toBe('Test Document');
      expect(result.description).toBe('Test Description');

      // Verify document was updated (updatedAt should change)
      const updatedDocument = await documentModel.findByPk(document.id);
      expect(updatedDocument?.name).toBe('Test Document');
      expect(updatedDocument?.description).toBe('Test Description');
    });

    it('should handle update departments to empty array', async () => {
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      // Add initial department
      await createDocumentDepartment({
        data: {
          documentId: document.id,
          departmentId: department.id,
        },
      });

      // Mock CheckDocumentAccessUseCase to return access
      const checkDocumentAccessUseCase = module.get(CheckDocumentAccessUseCase);
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        userId: user.id,
        departmentIds: [], // Empty array
      };

      const result = await updateDocumentUseCase.execute(params);

      expect(result.departments).toHaveLength(0);

      // Verify departments were removed
      const updatedDocument = await documentModel.findByPk(document.id, {
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
          },
        ],
      });
      expect(updatedDocument?.departments).toHaveLength(0);
    });
  });
});
