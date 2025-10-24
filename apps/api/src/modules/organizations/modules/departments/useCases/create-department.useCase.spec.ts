import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { CreateDepartmentUseCase } from './create-department.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { generateUniqueDepartmentName } from '../../../../../../tests/helpers/organization';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

describe('CreateDepartmentUseCase', () => {
  let module: TestingModule;
  let createDepartmentUseCase: CreateDepartmentUseCase;
  let sequelize: Sequelize;
  let departmentModel: typeof OrganizationDepartment;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    createDepartmentUseCase = module.get<CreateDepartmentUseCase>(
      CreateDepartmentUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    departmentModel = sequelize.models
      .OrganizationDepartment as typeof OrganizationDepartment;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create department with name only', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const departmentName = generateUniqueDepartmentName();

      const params = {
        organizationId: organization.id,
        name: departmentName,
      };

      const result = await createDepartmentUseCase.execute(params);

      expect(result).toMatchObject({
        organizationId: organization.id,
        name: departmentName,
        description: null,
      });
      expect(result.id).toBeDefined();
      expect(result.createdAt).toBeDefined();
      expect(result.updatedAt).toBeDefined();

      // Verify department was created in database
      const department = await departmentModel.findByPk(result.id);
      expect(department).toBeDefined();
      expect(department?.name).toBe(departmentName);
      expect(department?.organizationId).toBe(organization.id);
      expect(department?.description).toBeNull();
    });

    it('should create department with name and description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const departmentName = generateUniqueDepartmentName();
      const description = 'Department description';

      const params = {
        organizationId: organization.id,
        name: departmentName,
        description,
      };

      const result = await createDepartmentUseCase.execute(params);

      expect(result).toMatchObject({
        organizationId: organization.id,
        name: departmentName,
        description,
      });

      // Verify department was created in database
      const department = await departmentModel.findByPk(result.id);
      expect(department?.description).toBe(description);
    });

    it('should create multiple departments in same organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const departments = [
        generateUniqueDepartmentName('HR'),
        generateUniqueDepartmentName('Finance'),
        generateUniqueDepartmentName('IT'),
      ];

      const results = await Promise.all(
        departments.map((name) =>
          createDepartmentUseCase.execute({
            organizationId: organization.id,
            name,
          }),
        ),
      );

      expect(results).toHaveLength(3);
      expect(results.map((r) => r.name)).toEqual(
        expect.arrayContaining(departments),
      );

      // Verify all departments were created
      const createdDepartments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(createdDepartments).toHaveLength(3);
    });

    it('should create departments with same name in different organizations', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const departmentName = generateUniqueDepartmentName('HR');

      const result1 = await createDepartmentUseCase.execute({
        organizationId: organization1.id,
        name: departmentName,
      });

      const result2 = await createDepartmentUseCase.execute({
        organizationId: organization2.id,
        name: departmentName,
      });

      expect(result1.name).toBe(departmentName);
      expect(result2.name).toBe(departmentName);
      expect(result1.organizationId).toBe(organization1.id);
      expect(result2.organizationId).toBe(organization2.id);

      // Verify both departments exist
      const departments = await departmentModel.findAll({
        where: {
          name: departmentName,
          organizationId: [organization1.id, organization2.id],
        },
      });
      expect(departments).toHaveLength(2);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when organization not found', async () => {
      const params = {
        organizationId: randomUUID(),
        name: generateUniqueDepartmentName(),
      };

      await expect(createDepartmentUseCase.execute(params)).rejects.toThrow(
        new NotFoundException('Organização não encontrada'),
      );
    });

    it('should throw error when department name already exists in organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const departmentName = generateUniqueDepartmentName();

      // Create first department
      await createDepartmentUseCase.execute({
        organizationId: organization.id,
        name: departmentName,
      });

      // Try to create second department with same name
      await expect(
        createDepartmentUseCase.execute({
          organizationId: organization.id,
          name: departmentName,
        }),
      ).rejects.toThrow(
        new ConflictException(
          'Já existe um departamento com este nome nesta organização',
        ),
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent department creation', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const departmentName = generateUniqueDepartmentName();

      // Try to create departments concurrently
      const promises = [
        createDepartmentUseCase.execute({
          organizationId: organization.id,
          name: departmentName,
        }),
        createDepartmentUseCase.execute({
          organizationId: organization.id,
          name: departmentName,
        }),
      ];

      const results = await Promise.allSettled(promises);

      // One should succeed, one should fail
      const successful = results.filter((r) => r.status === 'fulfilled');
      const failed = results.filter((r) => r.status === 'rejected');

      expect(successful).toHaveLength(1);
      expect(failed).toHaveLength(1);

      // Verify only one department was created
      const departments = await departmentModel.findAll({
        where: { organizationId: organization.id, name: departmentName },
      });
      expect(departments).toHaveLength(1);
    });

    it('should handle special characters and unicode in name and description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const specialName =
        'Departamento & Financeiro (Ltda.) - Especial: @#$%^&*()';
      const unicodeDescription =
        'Descrição com caracteres especiais: ção, ñ, émojis 🚀';

      const params = {
        organizationId: organization.id,
        name: specialName,
        description: unicodeDescription,
      };

      const result = await createDepartmentUseCase.execute(params);

      expect(result.name).toBe(specialName);
      expect(result.description).toBe(unicodeDescription);

      // Verify department was created with special characters
      const department = await departmentModel.findByPk(result.id);
      expect(department?.name).toBe(specialName);
      expect(department?.description).toBe(unicodeDescription);
    });

    it('should handle very long name and description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const longName = 'A'.repeat(100);
      const longDescription = 'B'.repeat(1000);

      const params = {
        organizationId: organization.id,
        name: longName,
        description: longDescription,
      };

      const result = await createDepartmentUseCase.execute(params);

      expect(result.name).toBe(longName);
      expect(result.description).toBe(longDescription);
    });

    it('should handle empty description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: generateUniqueDepartmentName(),
        description: '',
      };

      const result = await createDepartmentUseCase.execute(params);

      expect(result.description).toBeNull();

      // Verify department was created with null description
      const department = await departmentModel.findByPk(result.id);
      expect(department?.description).toBeNull();
    });

    it('should handle null description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: generateUniqueDepartmentName(),
        description: null,
      };

      const result = await createDepartmentUseCase.execute(params);

      expect(result.description).toBeNull();
    });

    it('should handle undefined description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: generateUniqueDepartmentName(),
        // description not provided
      };

      const result = await createDepartmentUseCase.execute(params);

      expect(result.description).toBeNull();
    });

    it('should handle case sensitivity in department names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const departmentName = generateUniqueDepartmentName('HR');

      // Create first department
      await createDepartmentUseCase.execute({
        organizationId: organization.id,
        name: departmentName,
      });

      // Try to create department with different case
      await expect(
        createDepartmentUseCase.execute({
          organizationId: organization.id,
          name: departmentName.toLowerCase(),
        }),
      ).resolves.toBeDefined();

      // Verify both departments exist
      const departments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(departments).toHaveLength(2);
    });

    it('should handle whitespace in department names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const departmentName = generateUniqueDepartmentName('HR');

      // Create first department
      await createDepartmentUseCase.execute({
        organizationId: organization.id,
        name: departmentName,
      });

      // Try to create department with whitespace
      await expect(
        createDepartmentUseCase.execute({
          organizationId: organization.id,
          name: ` ${departmentName} `,
        }),
      ).resolves.toBeDefined();

      // Verify both departments exist
      const departments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(departments).toHaveLength(2);
    });

    it('should handle transaction rollback on error', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const departmentName = generateUniqueDepartmentName();

      // Create first department
      await createDepartmentUseCase.execute({
        organizationId: organization.id,
        name: departmentName,
      });

      const beforeCount = await departmentModel.count({
        where: { organizationId: organization.id },
      });

      // Try to create duplicate department
      await expect(
        createDepartmentUseCase.execute({
          organizationId: organization.id,
          name: departmentName,
        }),
      ).rejects.toThrow();

      // Verify no additional department was created
      const afterCount = await departmentModel.count({
        where: { organizationId: organization.id },
      });
      expect(afterCount).toBe(beforeCount);
    });

    it('should handle multiple organizations with same department names', async () => {
      const organizations = await Promise.all([
        createOrganization({ data: { name: generateUniqueOrgName() } }),
        createOrganization({ data: { name: generateUniqueOrgName() } }),
        createOrganization({ data: { name: generateUniqueOrgName() } }),
      ]);

      const departmentName = generateUniqueDepartmentName('HR');

      const results = await Promise.all(
        organizations.map((org) =>
          createDepartmentUseCase.execute({
            organizationId: org.id,
            name: departmentName,
          }),
        ),
      );

      expect(results).toHaveLength(3);
      expect(results.every((r) => r.name === departmentName)).toBe(true);

      // Verify all departments were created
      const departments = await departmentModel.findAll({
        where: { name: departmentName },
      });
      expect(departments).toHaveLength(3);
    });

    it('should handle rapid sequential department creation', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const departments = Array.from({ length: 10 }, (_, i) =>
        generateUniqueDepartmentName(`Dept${i}`),
      );

      const results = await Promise.all(
        departments.map((name) =>
          createDepartmentUseCase.execute({
            organizationId: organization.id,
            name,
          }),
        ),
      );

      expect(results).toHaveLength(10);

      // Verify all departments were created
      const createdDepartments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(createdDepartments).toHaveLength(10);
    });
  });
});
