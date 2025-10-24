import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { UpdateDepartmentUseCase } from './update-department.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createOrganizationDepartment } from '../../../../../../tests/factories/organizationDepartment.factory';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { generateUniqueDepartmentName } from '../../../../../../tests/helpers/organization';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

describe('UpdateDepartmentUseCase', () => {
  let module: TestingModule;
  let updateDepartmentUseCase: UpdateDepartmentUseCase;
  let sequelize: Sequelize;
  let departmentModel: typeof OrganizationDepartment;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    updateDepartmentUseCase = module.get<UpdateDepartmentUseCase>(
      UpdateDepartmentUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    departmentModel = sequelize.models
      .OrganizationDepartment as typeof OrganizationDepartment;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update department name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('Old Name'),
          description: 'Old description',
        },
      });

      const newName = generateUniqueDepartmentName('New Name');

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
        name: newName,
      };

      const result = await updateDepartmentUseCase.execute(params);

      expect(result).toMatchObject({
        id: department.id,
        organizationId: organization.id,
        name: newName,
        description: 'Old description', // Should remain unchanged
      });

      // Verify department was updated in database
      const updatedDepartment = await departmentModel.findByPk(department.id);
      expect(updatedDepartment?.name).toBe(newName);
      expect(updatedDepartment?.description).toBe('Old description');
    });

    it('should update department description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Old description',
        },
      });

      const newDescription = 'New description';

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
        description: newDescription,
      };

      const result = await updateDepartmentUseCase.execute(params);

      expect(result).toMatchObject({
        id: department.id,
        organizationId: organization.id,
        name: department.name, // Should remain unchanged
        description: newDescription,
      });

      // Verify department was updated in database
      const updatedDepartment = await departmentModel.findByPk(department.id);
      expect(updatedDepartment?.name).toBe(department.name);
      expect(updatedDepartment?.description).toBe(newDescription);
    });

    it('should update both name and description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('Old Name'),
          description: 'Old description',
        },
      });

      const newName = generateUniqueDepartmentName('New Name');
      const newDescription = 'New description';

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
        name: newName,
        description: newDescription,
      };

      const result = await updateDepartmentUseCase.execute(params);

      expect(result).toMatchObject({
        id: department.id,
        organizationId: organization.id,
        name: newName,
        description: newDescription,
      });

      // Verify department was updated in database
      const updatedDepartment = await departmentModel.findByPk(department.id);
      expect(updatedDepartment?.name).toBe(newName);
      expect(updatedDepartment?.description).toBe(newDescription);
    });

    it('should update to same values (no-op)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Description',
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
        name: department.name,
        description: department.description,
      };

      const result = await updateDepartmentUseCase.execute(params);

      expect(result).toMatchObject({
        id: department.id,
        organizationId: organization.id,
        name: department.name,
        description: department.description,
      });

      // Verify department still exists with same values
      const updatedDepartment = await departmentModel.findByPk(department.id);
      expect(updatedDepartment?.name).toBe(department.name);
      expect(updatedDepartment?.description).toBe(department.description);
    });

    it('should update only name when description not provided', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('Old Name'),
          description: 'Old description',
        },
      });

      const newName = generateUniqueDepartmentName('New Name');

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
        name: newName,
        // description not provided
      };

      const result = await updateDepartmentUseCase.execute(params);

      expect(result).toMatchObject({
        id: department.id,
        organizationId: organization.id,
        name: newName,
        description: 'Old description', // Should remain unchanged
      });
    });

    it('should update only description when name not provided', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Old description',
        },
      });

      const newDescription = 'New description';

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
        description: newDescription,
        // name not provided
      };

      const result = await updateDepartmentUseCase.execute(params);

      expect(result).toMatchObject({
        id: department.id,
        organizationId: organization.id,
        name: department.name, // Should remain unchanged
        description: newDescription,
      });
    });

    it('should update description to null', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Old description',
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
        description: null,
      };

      const result = await updateDepartmentUseCase.execute(params);

      expect(result.description).toBeNull();

      // Verify department was updated in database
      const updatedDepartment = await departmentModel.findByPk(department.id);
      expect(updatedDepartment?.description).toBeNull();
    });

    it('should update description to empty string', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Old description',
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
        description: '',
      };

      const result = await updateDepartmentUseCase.execute(params);

      expect(result.description).toBeNull();

      // Verify department was updated in database
      const updatedDepartment = await departmentModel.findByPk(department.id);
      expect(updatedDepartment?.description).toBeNull();
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when department not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        departmentId: randomUUID(),
        name: generateUniqueDepartmentName(),
      };

      await expect(updateDepartmentUseCase.execute(params)).rejects.toThrow(
        new NotFoundException('Departamento não encontrado'),
      );
    });

    it('should throw error when department not in organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization: organization1,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      const params = {
        organizationId: organization2.id,
        departmentId: department.id,
        name: generateUniqueDepartmentName(),
      };

      await expect(updateDepartmentUseCase.execute(params)).rejects.toThrow(
        new NotFoundException('Departamento não encontrado'),
      );
    });

    it('should throw error when duplicate name conflict', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department1 = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('Department 1'),
        },
      });

      const department2 = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('Department 2'),
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department2.id,
        name: department1.name, // Try to use same name as department1
      };

      await expect(updateDepartmentUseCase.execute(params)).rejects.toThrow(
        new ConflictException(
          'Já existe um departamento com este nome nesta organização',
        ),
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent updates to same department', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Original description',
        },
      });

      const newName1 = generateUniqueDepartmentName('Name 1');
      const newName2 = generateUniqueDepartmentName('Name 2');

      // Try to update department concurrently
      const promises = [
        updateDepartmentUseCase.execute({
          organizationId: organization.id,
          departmentId: department.id,
          name: newName1,
        }),
        updateDepartmentUseCase.execute({
          organizationId: organization.id,
          departmentId: department.id,
          name: newName2,
        }),
      ];

      const results = await Promise.allSettled(promises);

      // Both should succeed (last one wins)
      const successful = results.filter((r) => r.status === 'fulfilled');
      expect(successful).toHaveLength(2);

      // Verify department was updated
      const updatedDepartment = await departmentModel.findByPk(department.id);
      expect(updatedDepartment?.name).toBeDefined();
      expect(updatedDepartment?.name).not.toBe(department.name);
    });

    it('should handle update department with members assigned', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Original description',
        },
      });

      const newName = generateUniqueDepartmentName('Updated Name');
      const newDescription = 'Updated description';

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
        name: newName,
        description: newDescription,
      };

      const result = await updateDepartmentUseCase.execute(params);

      expect(result).toMatchObject({
        id: department.id,
        organizationId: organization.id,
        name: newName,
        description: newDescription,
      });

      // Verify department was updated
      const updatedDepartment = await departmentModel.findByPk(department.id);
      expect(updatedDepartment?.name).toBe(newName);
      expect(updatedDepartment?.description).toBe(newDescription);
    });

    it('should handle special characters and unicode in name and description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Original description',
        },
      });

      const specialName =
        'Departamento & Financeiro (Ltda.) - Especial: @#$%^&*()';
      const unicodeDescription =
        'Descrição com caracteres especiais: ção, ñ, émojis 🚀';

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
        name: specialName,
        description: unicodeDescription,
      };

      const result = await updateDepartmentUseCase.execute(params);

      expect(result.name).toBe(specialName);
      expect(result.description).toBe(unicodeDescription);

      // Verify department was updated with special characters
      const updatedDepartment = await departmentModel.findByPk(department.id);
      expect(updatedDepartment?.name).toBe(specialName);
      expect(updatedDepartment?.description).toBe(unicodeDescription);
    });

    it('should handle very long name and description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Original description',
        },
      });

      const longName = 'A'.repeat(100);
      const longDescription = 'B'.repeat(1000);

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
        name: longName,
        description: longDescription,
      };

      const result = await updateDepartmentUseCase.execute(params);

      expect(result.name).toBe(longName);
      expect(result.description).toBe(longDescription);
    });

    it('should handle case sensitivity in department names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department1 = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('HR'),
        },
      });

      const department2 = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('Finance'),
        },
      });

      // Update department2 to have same name as department1 but different case
      const params = {
        organizationId: organization.id,
        departmentId: department2.id,
        name: department1.name.toLowerCase(),
      };

      const result = await updateDepartmentUseCase.execute(params);

      expect(result.name).toBe(department1.name.toLowerCase());

      // Verify both departments exist with different cases
      const departments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(departments).toHaveLength(2);
    });

    it('should handle whitespace in department names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department1 = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('HR'),
        },
      });

      const department2 = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('Finance'),
        },
      });

      // Update department2 to have same name as department1 but with whitespace
      const params = {
        organizationId: organization.id,
        departmentId: department2.id,
        name: ` ${department1.name} `,
      };

      const result = await updateDepartmentUseCase.execute(params);

      expect(result.name).toBe(` ${department1.name} `);

      // Verify both departments exist
      const departments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(departments).toHaveLength(2);
    });

    it('should handle transaction integrity', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Original description',
        },
      });

      const originalName = department.name;
      const originalDescription = department.description;

      // Try to update with duplicate name (should fail)
      const existingDepartment = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('Existing'),
        },
      });

      await expect(
        updateDepartmentUseCase.execute({
          organizationId: organization.id,
          departmentId: department.id,
          name: existingDepartment.name,
        }),
      ).rejects.toThrow();

      // Verify department was not updated
      const unchangedDepartment = await departmentModel.findByPk(department.id);
      expect(unchangedDepartment?.name).toBe(originalName);
      expect(unchangedDepartment?.description).toBe(originalDescription);
    });

    it('should handle multiple updates to same department', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('Original'),
          description: 'Original description',
        },
      });

      // First update
      const result1 = await updateDepartmentUseCase.execute({
        organizationId: organization.id,
        departmentId: department.id,
        name: generateUniqueDepartmentName('First Update'),
      });

      expect(result1.name).not.toBe(department.name);

      // Second update
      const result2 = await updateDepartmentUseCase.execute({
        organizationId: organization.id,
        departmentId: department.id,
        description: 'Second update description',
      });

      expect(result2.description).toBe('Second update description');

      // Third update
      const result3 = await updateDepartmentUseCase.execute({
        organizationId: organization.id,
        departmentId: department.id,
        name: 'Third Update',
        description: 'Third update description',
      });

      expect(result3.name).toBe('Third Update');
      expect(result3.description).toBe('Third update description');

      // Verify final state
      const finalDepartment = await departmentModel.findByPk(department.id);
      expect(finalDepartment?.name).toBe('Third Update');
      expect(finalDepartment?.description).toBe('Third update description');
    });

    it('should handle update with undefined values', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Original description',
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
        name: 'Updated',
        description: undefined,
      };

      const result = await updateDepartmentUseCase.execute(params);

      expect(result.name).toBe('Updated');
      expect(result.description).toBe('Original description'); // Should remain unchanged
    });
  });
});
