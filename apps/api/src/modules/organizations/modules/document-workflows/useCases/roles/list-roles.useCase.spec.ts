import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { ListRolesUseCase } from './list-roles.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';

describe('ListRolesUseCase', () => {
  let module: TestingModule;
  let useCase: ListRolesUseCase;
  let sequelize: Sequelize;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    useCase = module.get<ListRolesUseCase>(ListRolesUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all active roles', async () => {
      const organization = await createOrganization();

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Role 1',
          isSystemRole: true,
        },
      });

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Role 2',
          isSystemRole: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
      });

      expect(result.roles).toHaveLength(2);
      expect(result.roles[0].name).toBe('Role 1');
      expect(result.roles[0].isSystemRole).toBe(true);
      expect(result.roles[1].name).toBe('Role 2');
      expect(result.roles[1].isSystemRole).toBe(false);
    });

    it('should filter out inactive roles by default', async () => {
      const organization = await createOrganization();

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Active Role',
          isActive: true,
        },
      });

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Inactive Role',
          isActive: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
      });

      expect(result.roles).toHaveLength(1);
      expect(result.roles[0].name).toBe('Active Role');
    });

    it('should include inactive roles when requested', async () => {
      const organization = await createOrganization();

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Active Role',
          isActive: true,
        },
      });

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Inactive Role',
          isActive: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        includeInactive: true,
      });

      expect(result.roles).toHaveLength(2);
    });

    it('should return system roles first, then alphabetically', async () => {
      const organization = await createOrganization();

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Zebra Custom',
          isSystemRole: false,
        },
      });

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Alpha System',
          isSystemRole: true,
        },
      });

      await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Beta Custom',
          isSystemRole: false,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
      });

      expect(result.roles[0].name).toBe('Alpha System');
      expect(result.roles[0].isSystemRole).toBe(true);
      expect(result.roles[1].name).toBe('Beta Custom');
      expect(result.roles[2].name).toBe('Zebra Custom');
    });

    it('should only return roles from specified organization', async () => {
      const org1 = await createOrganization({ data: { name: 'Org 1' } });
      const org2 = await createOrganization({ data: { name: 'Org 2' } });

      await createOrganizationRole({
        data: {
          organizationId: org1.id,
          name: 'Org 1 Role',
        },
      });

      await createOrganizationRole({
        data: {
          organizationId: org2.id,
          name: 'Org 2 Role',
        },
      });

      const result = await useCase.execute({
        organizationId: org1.id,
      });

      expect(result.roles).toHaveLength(1);
      expect(result.roles[0].name).toBe('Org 1 Role');
    });

    it('should return empty array when no roles exist', async () => {
      const organization = await createOrganization();

      const result = await useCase.execute({
        organizationId: organization.id,
      });

      expect(result.roles).toEqual([]);
    });
  });
});
