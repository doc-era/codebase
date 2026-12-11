import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { CreateRoleUseCase } from './create-role.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationRole from '../../../../../../database/models/organization-role.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';

describe('CreateRoleUseCase', () => {
  let module: TestingModule;
  let useCase: CreateRoleUseCase;
  let sequelize: Sequelize;
  let roleModel: typeof OrganizationRole;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [CreateRoleUseCase],
    }).compile();

    useCase = module.get<CreateRoleUseCase>(CreateRoleUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    roleModel = sequelize.models.OrganizationRole as typeof OrganizationRole;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create a custom role successfully', async () => {
      const organization = await createOrganization({
        data: { name: 'Test Org' },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        name: 'Analista de Compliance',
        description: 'Responsável por análises de compliance',
      });

      expect(result.id).toBeDefined();
      expect(result.name).toBe('Analista de Compliance');
      expect(result.description).toBe('Responsável por análises de compliance');
      expect(result.isSystemRole).toBe(false);
      expect(result.isActive).toBe(true);

      const role = await roleModel.findByPk(result.id);
      expect(role).toBeDefined();
      expect(role?.name).toBe('Analista de Compliance');
      expect(role?.isSystemRole).toBe(false);
    });

    it('should trim whitespace from name and description', async () => {
      const organization = await createOrganization();

      const result = await useCase.execute({
        organizationId: organization.id,
        name: '  Test Role  ',
        description: '  Test Description  ',
      });

      expect(result.name).toBe('Test Role');
      expect(result.description).toBe('Test Description');
    });

    it('should create role with null description if not provided', async () => {
      const organization = await createOrganization();

      const result = await useCase.execute({
        organizationId: organization.id,
        name: 'Test Role',
      });

      expect(result.description).toBeNull();
    });
  });

  describe('Failure Cases', () => {
    it('should throw BadRequestException when name is empty', async () => {
      const organization = await createOrganization();

      await expect(
        useCase.execute({
          organizationId: organization.id,
          name: '',
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.workflows.roleNameRequired',
      });
    });

    it('should throw BadRequestException when name is only whitespace', async () => {
      const organization = await createOrganization();

      await expect(
        useCase.execute({
          organizationId: organization.id,
          name: '   ',
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.workflows.roleNameRequired',
      });
    });

    it('should throw ConflictException when role with same name exists', async () => {
      const organization = await createOrganization();

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Existing Role',
        },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          name: 'Existing Role',
        }),
      ).rejects.toMatchObject({
        status: 409,
        code: 'errors.workflows.roleNameExists',
      });
    });

    it('should allow same role name in different organizations', async () => {
      const org1 = await createOrganization({ data: { name: 'Org 1' } });
      const org2 = await createOrganization({ data: { name: 'Org 2' } });

      await createOrganizationRole({
        data: {
          organizationId: org1.id,
          name: 'Shared Role',
        },
      });

      const result = await useCase.execute({
        organizationId: org2.id,
        name: 'Shared Role',
      });

      expect(result).toBeDefined();
      expect(result.name).toBe('Shared Role');
    });
  });

  describe('Edge Cases', () => {
    it('should work with transaction', async () => {
      const organization = await createOrganization();
      const transaction = await sequelize.transaction();

      try {
        const result = await useCase.execute(
          {
            organizationId: organization.id,
            name: 'Transaction Role',
          },
          transaction,
        );

        expect(result.id).toBeDefined();

        const role = await roleModel.findByPk(result.id, { transaction });
        expect(role).toBeDefined();

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });
});
