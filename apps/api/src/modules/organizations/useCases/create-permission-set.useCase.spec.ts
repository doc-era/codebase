import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../app.module';
import { CreatePermissionSetUseCase } from './create-permission-set.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import OrganizationPermissionSetPermission from '../../../database/models/organization-permission-set-permission.model';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createOrganizationPermission } from '../../../../tests/factories/organizationPermission.factory';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { BadRequestException } from '@nestjs/common';

describe('CreatePermissionSetUseCase', () => {
  let module: TestingModule;
  let createPermissionSetUseCase: CreatePermissionSetUseCase;
  let sequelize: Sequelize;
  let permissionSetModel: typeof OrganizationPermissionSet;
  let permissionSetPermissionModel: typeof OrganizationPermissionSetPermission;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    createPermissionSetUseCase = module.get<CreatePermissionSetUseCase>(
      CreatePermissionSetUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    permissionSetModel = sequelize.models
      .OrganizationPermissionSet as typeof OrganizationPermissionSet;
    permissionSetPermissionModel = sequelize.models
      .OrganizationPermissionSetPermission as typeof OrganizationPermissionSetPermission;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create permission set with permissions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissions = await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'read_documents',
            description: 'Read documents',
            resource: 'documents',
            action: 'read',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'write_documents',
            description: 'Write documents',
            resource: 'documents',
            action: 'write',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        name: 'Editor',
        description: 'Editor permissions',
        permissionIds: permissions.map((p) => p.id),
      };

      const result = await createPermissionSetUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        name: 'Editor',
        description: 'Editor permissions',
      });

      // Verify permission set was created in database
      const permissionSet = await permissionSetModel.findByPk(result.id);
      expect(permissionSet).toBeDefined();
      expect(permissionSet?.name).toBe('Editor');
      expect(permissionSet?.description).toBe('Editor permissions');
      expect(permissionSet?.organizationId).toBe(organization.id);
      expect(permissionSet?.isActive).toBe(true);

      // Verify permissions were associated
      const permissionAssociations = await permissionSetPermissionModel.findAll(
        {
          where: { permissionSetId: result.id },
        },
      );
      expect(permissionAssociations).toHaveLength(2);
    });

    it('should create permission set without permissions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: 'Viewer',
        description: 'Viewer permissions',
        permissionIds: [],
      };

      const result = await createPermissionSetUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        name: 'Viewer',
        description: 'Viewer permissions',
      });

      // Verify permission set was created
      const permissionSet = await permissionSetModel.findByPk(result.id);
      expect(permissionSet).toBeDefined();

      // Verify no permissions were associated
      const permissionAssociations = await permissionSetPermissionModel.findAll(
        {
          where: { permissionSetId: result.id },
        },
      );
      expect(permissionAssociations).toHaveLength(0);
    });

    it('should create permission set with single permission', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permission = await createOrganizationPermission({
        data: {
          name: 'read_documents',
          description: 'Read documents',
          resource: 'documents',
          action: 'read',
        },
      });

      const params = {
        organizationId: organization.id,
        name: 'Reader',
        description: 'Reader permissions',
        permissionIds: [permission.id],
      };

      const result = await createPermissionSetUseCase.execute(params);

      expect(result.name).toBe('Reader');
      expect(result.description).toBe('Reader permissions');

      // Verify permission was associated
      const permissionAssociation = await permissionSetPermissionModel.findOne({
        where: {
          permissionSetId: result.id,
          permissionId: permission.id,
        },
      });
      expect(permissionAssociation).toBeDefined();
    });

    it('should create permission set with many permissions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissions = await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'read_documents',
            description: 'Read documents',
            resource: 'documents',
            action: 'read',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'write_documents',
            description: 'Write documents',
            resource: 'documents',
            action: 'write',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'delete_documents',
            description: 'Delete documents',
            resource: 'documents',
            action: 'delete',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'manage_users',
            description: 'Manage users',
            resource: 'users',
            action: 'manage',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'view_analytics',
            description: 'View analytics',
            resource: 'analytics',
            action: 'view',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        name: 'Super Admin',
        description: 'Super administrator permissions',
        permissionIds: permissions.map((p) => p.id),
      };

      const result = await createPermissionSetUseCase.execute(params);

      expect(result.name).toBe('Super Admin');
      expect(result.description).toBe('Super administrator permissions');

      // Verify all permissions were associated
      const permissionAssociations = await permissionSetPermissionModel.findAll(
        {
          where: { permissionSetId: result.id },
        },
      );
      expect(permissionAssociations).toHaveLength(5);
    });

    it('should handle special characters in name and description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: 'Admin & Manager (Senior)',
        description:
          'Administrator and Manager permissions with special characters: @#$%^&*()',
        permissionIds: [],
      };

      const result = await createPermissionSetUseCase.execute(params);

      expect(result.name).toBe('Admin & Manager (Senior)');
      expect(result.description).toBe(
        'Administrator and Manager permissions with special characters: @#$%^&*()',
      );
    });

    it('should handle unicode characters in name and description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: 'Administrador & Gerenciador',
        description:
          'Permissões de administrador e gerenciador com caracteres especiais: ção',
        permissionIds: [],
      };

      const result = await createPermissionSetUseCase.execute(params);

      expect(result.name).toBe('Administrador & Gerenciador');
      expect(result.description).toBe(
        'Permissões de administrador e gerenciador com caracteres especiais: ção',
      );
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when permission set name already exists', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      // Create first permission set
      await createPermissionSetUseCase.execute({
        organizationId: organization.id,
        name: 'Admin',
        description: 'Admin permissions',
        permissionIds: [],
      });

      const params = {
        organizationId: organization.id,
        name: 'Admin', // Same name
        description: 'Another admin permissions',
        permissionIds: [],
      };

      await expect(createPermissionSetUseCase.execute(params)).rejects.toThrow(
        new BadRequestException(
          'A permission set with this name already exists',
        ),
      );
    });

    it('should allow same name in different organizations', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      // Create permission set in first organization
      await createPermissionSetUseCase.execute({
        organizationId: organization1.id,
        name: 'Admin',
        description: 'Admin permissions',
        permissionIds: [],
      });

      const params = {
        organizationId: organization2.id,
        name: 'Admin', // Same name, different organization
        description: 'Admin permissions',
        permissionIds: [],
      };

      const result = await createPermissionSetUseCase.execute(params);

      expect(result.name).toBe('Admin');
      expect(result.id).toBeDefined();
    });

    it('should throw error when permission not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: 'Admin',
        description: 'Admin permissions',
        permissionIds: ['non-existent-permission-id'],
      };

      await expect(
        createPermissionSetUseCase.execute(params),
      ).rejects.toThrow();
    });

    it('should throw error when some permissions not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const validPermission = await createOrganizationPermission({
        data: {
          name: 'read_documents',
          description: 'Read documents',
          resource: 'documents',
          action: 'read',
        },
      });

      const params = {
        organizationId: organization.id,
        name: 'Admin',
        description: 'Admin permissions',
        permissionIds: [validPermission.id, 'non-existent-permission-id'],
      };

      await expect(
        createPermissionSetUseCase.execute(params),
      ).rejects.toThrow();
    });

    it('should throw error when organization ID is invalid format', async () => {
      const params = {
        organizationId: 'invalid-format',
        name: 'Admin',
        description: 'Admin permissions',
        permissionIds: [],
      };

      await expect(
        createPermissionSetUseCase.execute(params),
      ).rejects.toThrow();
    });

    it('should throw error when permission ID is invalid format', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: 'Admin',
        description: 'Admin permissions',
        permissionIds: ['invalid-format'],
      };

      await expect(
        createPermissionSetUseCase.execute(params),
      ).rejects.toThrow();
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: 'No Description',
        description: '',
        permissionIds: [],
      };

      const result = await createPermissionSetUseCase.execute(params);

      expect(result.name).toBe('No Description');
      expect(result.description).toBe('');
    });

    it('should handle whitespace in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        name: '  Admin  ',
        description: 'Admin permissions',
        permissionIds: [],
      };

      const result = await createPermissionSetUseCase.execute(params);

      expect(result.name).toBe('  Admin  ');
    });

    it('should handle concurrent permission set creation', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params1 = {
        organizationId: organization.id,
        name: 'Admin1',
        description: 'Admin permissions 1',
        permissionIds: [],
      };

      const params2 = {
        organizationId: organization.id,
        name: 'Admin2',
        description: 'Admin permissions 2',
        permissionIds: [],
      };

      // Execute concurrent creation
      const promises = [
        createPermissionSetUseCase.execute(params1),
        createPermissionSetUseCase.execute(params2),
      ];

      const results = await Promise.all(promises);

      expect(results).toHaveLength(2);
      expect(results.map((r) => r.name)).toEqual(['Admin1', 'Admin2']);
    });

    it('should handle duplicate permission IDs', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permission = await createOrganizationPermission({
        data: {
          name: 'read_documents',
          description: 'Read documents',
          resource: 'documents',
          action: 'read',
        },
      });

      const params = {
        organizationId: organization.id,
        name: 'Admin',
        description: 'Admin permissions',
        permissionIds: [permission.id, permission.id, permission.id],
      };

      const result = await createPermissionSetUseCase.execute(params);

      expect(result.name).toBe('Admin');

      // Verify only one association was created
      const permissionAssociations = await permissionSetPermissionModel.findAll(
        {
          where: { permissionSetId: result.id },
        },
      );
      expect(permissionAssociations).toHaveLength(1);
    });

    it('should handle transaction rollback on error', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const beforeCount = await permissionSetModel.count();

      const params = {
        organizationId: organization.id,
        name: 'Admin',
        description: 'Admin permissions',
        permissionIds: ['non-existent-permission-id'],
      };

      await expect(
        createPermissionSetUseCase.execute(params),
      ).rejects.toThrow();

      // Verify no permission set was created
      const afterCount = await permissionSetModel.count();
      expect(afterCount).toBe(beforeCount);
    });

    it('should handle case sensitivity in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      // Create first permission set
      await createPermissionSetUseCase.execute({
        organizationId: organization.id,
        name: 'Admin',
        description: 'Admin permissions',
        permissionIds: [],
      });

      const params = {
        organizationId: organization.id,
        name: 'admin', // Different case
        description: 'Admin permissions',
        permissionIds: [],
      };

      const result = await createPermissionSetUseCase.execute(params);

      expect(result.name).toBe('admin');
    });

    it('should handle special characters in permission names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissions = await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'read_documents',
            description: 'Read documents',
            resource: 'documents',
            action: 'read',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'write_documents',
            description: 'Write documents',
            resource: 'documents',
            action: 'write',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        name: 'Admin & Manager',
        description: 'Admin and Manager permissions',
        permissionIds: permissions.map((p) => p.id),
      };

      const result = await createPermissionSetUseCase.execute(params);

      expect(result.name).toBe('Admin & Manager');
      expect(result.description).toBe('Admin and Manager permissions');
    });

    it('should handle very large number of permissions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      // Create many permissions
      const permissions = [];
      for (let i = 0; i < 100; i++) {
        const permission = await createOrganizationPermission({
          data: {
            name: `permission_${i}`,
            description: `Permission ${i}`,
            resource: `resource_${i}`,
            action: `action_${i}`,
          },
        });
        permissions.push(permission);
      }

      const params = {
        organizationId: organization.id,
        name: 'Super Admin',
        description: 'Super admin permissions',
        permissionIds: permissions.map((p) => p.id),
      };

      const result = await createPermissionSetUseCase.execute(params);

      expect(result.name).toBe('Super Admin');

      // Verify all permissions were associated
      const permissionAssociations = await permissionSetPermissionModel.findAll(
        {
          where: { permissionSetId: result.id },
        },
      );
      expect(permissionAssociations).toHaveLength(100);
    });
  });
});
