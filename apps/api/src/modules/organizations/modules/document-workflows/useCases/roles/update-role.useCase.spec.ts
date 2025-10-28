import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { UpdateRoleUseCase } from './update-role.useCase';
import { Sequelize } from 'sequelize-typescript';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';
import OrganizationRole from '../../../../../../database/models/organization-role.model';
import { randomUUID } from 'node:crypto';

describe('UpdateRoleUseCase', () => {
  let module: TestingModule;
  let useCase: UpdateRoleUseCase;
  let sequelize: Sequelize;
  let roleModel: typeof OrganizationRole;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    useCase = module.get<UpdateRoleUseCase>(UpdateRoleUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    roleModel = sequelize.models.OrganizationRole as typeof OrganizationRole;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update role name successfully', async () => {
      const organization = await createOrganization();
      const role = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Old Name',
          isSystemRole: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        roleId: role.id,
        name: 'New Name',
      });

      expect(result.name).toBe('New Name');

      const updatedRole = await roleModel.findByPk(role.id);
      expect(updatedRole?.name).toBe('New Name');
    });

    it('should update role description', async () => {
      const organization = await createOrganization();
      const role = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Test Role',
          description: 'Old Description',
          isSystemRole: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        roleId: role.id,
        description: 'New Description',
      });

      expect(result.description).toBe('New Description');
    });

    it('should update role isActive status', async () => {
      const organization = await createOrganization();
      const role = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Test Role',
          isActive: true,
          isSystemRole: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        roleId: role.id,
        isActive: false,
      });

      expect(result.isActive).toBe(false);
    });

    it('should update multiple fields at once', async () => {
      const organization = await createOrganization();
      const role = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Old Name',
          description: 'Old Description',
          isActive: true,
          isSystemRole: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        roleId: role.id,
        name: 'New Name',
        description: 'New Description',
        isActive: false,
      });

      expect(result.name).toBe('New Name');
      expect(result.description).toBe('New Description');
      expect(result.isActive).toBe(false);
    });

    it('should trim whitespace from fields', async () => {
      const organization = await createOrganization();
      const role = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Test Role',
          isSystemRole: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        roleId: role.id,
        name: '  Updated Name  ',
        description: '  Updated Description  ',
      });

      expect(result.name).toBe('Updated Name');
      expect(result.description).toBe('Updated Description');
    });
  });

  describe('Failure Cases', () => {
    it('should throw NotFoundException when role does not exist', async () => {
      const organization = await createOrganization();

      await expect(
        useCase.execute({
          organizationId: organization.id,
          roleId: randomUUID(),
          name: 'New Name',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when trying to update system role', async () => {
      const organization = await createOrganization();
      const systemRole = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'System Role',
          isSystemRole: true,
        },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          roleId: systemRole.id,
          name: 'New Name',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw ConflictException when updating to existing name', async () => {
      const organization = await createOrganization();

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Existing Role',
          isSystemRole: false,
        },
      });

      const roleToUpdate = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Role to Update',
          isSystemRole: false,
        },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          roleId: roleToUpdate.id,
          name: 'Existing Role',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException when name is empty string', async () => {
      const organization = await createOrganization();
      const role = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Test Role',
          isSystemRole: false,
        },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          roleId: role.id,
          name: '',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when name is only whitespace', async () => {
      const organization = await createOrganization();
      const role = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Test Role',
          isSystemRole: false,
        },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          roleId: role.id,
          name: '   ',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Edge Cases', () => {
    it('should allow updating to same name', async () => {
      const organization = await createOrganization();
      const role = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Test Role',
          isSystemRole: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        roleId: role.id,
        name: 'Test Role',
        description: 'New Description',
      });

      expect(result.name).toBe('Test Role');
      expect(result.description).toBe('New Description');
    });

    it('should work with transaction', async () => {
      const organization = await createOrganization();
      const role = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Test Role',
          isSystemRole: false,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const result = await useCase.execute(
          {
            organizationId: organization.id,
            roleId: role.id,
            name: 'Updated Name',
          },
          transaction,
        );

        expect(result.name).toBe('Updated Name');
        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });
});
