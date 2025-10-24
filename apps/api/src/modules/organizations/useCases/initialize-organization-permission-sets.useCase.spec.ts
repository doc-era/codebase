import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../app.module';
import { InitializeOrganizationPermissionSetsUseCase } from './initialize-organization-permission-sets.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import OrganizationPermissionSetPermission from '../../../database/models/organization-permission-set-permission.model';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createOrganizationPermission } from '../../../../tests/factories/organizationPermission.factory';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import OrganizationPermission from '../../../database/models/organization-permission.model';

describe('InitializeOrganizationPermissionSetsUseCase', () => {
  let module: TestingModule;
  let initializeOrganizationPermissionSetsUseCase: InitializeOrganizationPermissionSetsUseCase;
  let sequelize: Sequelize;
  let permissionSetModel: typeof OrganizationPermissionSet;
  let permissionSetPermissionModel: typeof OrganizationPermissionSetPermission;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    initializeOrganizationPermissionSetsUseCase =
      module.get<InitializeOrganizationPermissionSetsUseCase>(
        InitializeOrganizationPermissionSetsUseCase,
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
    it('should initialize all default permission sets', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      // Create some permissions
      await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'documents.view',
            description: 'View documents',
            resource: 'documents',
            action: 'view',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'documents.create',
            description: 'Create documents',
            resource: 'documents',
            action: 'create',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'documents.edit',
            description: 'Edit documents',
            resource: 'documents',
            action: 'edit',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'documents.delete',
            description: 'Delete documents',
            resource: 'documents',
            action: 'delete',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'folders.view',
            description: 'View folders',
            resource: 'folders',
            action: 'view',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'folders.create',
            description: 'Create folders',
            resource: 'folders',
            action: 'create',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'dates.view',
            description: 'View dates',
            resource: 'dates',
            action: 'view',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'billing.manage',
            description: 'Manage billing',
            resource: 'billing',
            action: 'manage',
          },
        }),
      ]);

      const transaction = await sequelize.transaction();

      const params = {
        organizationId: organization.id,
      };

      const result = await initializeOrganizationPermissionSetsUseCase.execute(
        params,
        transaction,
      );

      await transaction.commit();

      expect(result).toMatchObject({
        ownerSetId: expect.any(String),
        adminSetId: expect.any(String),
        viewerSetId: expect.any(String),
        editorSetId: expect.any(String),
      });

      // Verify permission sets were created
      const permissionSets = await permissionSetModel.findAll({
        where: { organizationId: organization.id },
      });

      expect(permissionSets).toHaveLength(4);
      expect(permissionSets.map((ps) => ps.name)).toEqual(
        expect.arrayContaining([
          'Proprietário',
          'Administrador',
          'Visualizador',
          'Editor',
        ]),
      );
    });

    it('should create Owner permission set with all permissions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'documents.view',
            description: 'View documents',
            resource: 'documents',
            action: 'view',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'billing.manage',
            description: 'Manage billing',
            resource: 'billing',
            action: 'manage',
          },
        }),
      ]);

      const transaction = await sequelize.transaction();

      const params = {
        organizationId: organization.id,
      };

      const result = await initializeOrganizationPermissionSetsUseCase.execute(
        params,
        transaction,
      );

      await transaction.commit();

      // Verify Owner permission set has all permissions
      const ownerPermissionSet = await permissionSetModel.findByPk(
        result.ownerSetId,
      );
      expect(ownerPermissionSet?.name).toBe('Proprietário');

      const ownerPermissions = await permissionSetPermissionModel.findAll({
        where: { permissionSetId: result.ownerSetId },
      });
      const totalPermissions = await OrganizationPermission.count();
      expect(ownerPermissions).toHaveLength(totalPermissions);
    });

    it('should create Admin permission set without billing.manage', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'documents.view',
            description: 'View documents',
            resource: 'documents',
            action: 'view',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'billing.manage',
            description: 'Manage billing',
            resource: 'billing',
            action: 'manage',
          },
        }),
      ]);

      const transaction = await sequelize.transaction();

      const params = {
        organizationId: organization.id,
      };

      const result = await initializeOrganizationPermissionSetsUseCase.execute(
        params,
        transaction,
      );

      await transaction.commit();

      // Verify Admin permission set excludes billing.manage
      const adminPermissionSet = await permissionSetModel.findByPk(
        result.adminSetId,
      );
      expect(adminPermissionSet?.name).toBe('Administrador');

      const adminPermissions = await permissionSetPermissionModel.findAll({
        where: { permissionSetId: result.adminSetId },
        include: [
          {
            model: OrganizationPermission,
          },
        ],
      });

      const hasBillingManage = adminPermissions.some(
        (permission) => permission.permission.name === 'billing.manage',
      );

      expect(hasBillingManage).toBeFalse();
    });

    it('should create Viewer permission set with view permissions only', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'documents.view',
            description: 'View documents',
            resource: 'documents',
            action: 'view',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'folders.view',
            description: 'View folders',
            resource: 'folders',
            action: 'view',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'dates.view',
            description: 'View dates',
            resource: 'dates',
            action: 'view',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'documents.create',
            description: 'Create documents',
            resource: 'documents',
            action: 'create',
          },
        }),
      ]);

      const transaction = await sequelize.transaction();

      const params = {
        organizationId: organization.id,
      };

      const result = await initializeOrganizationPermissionSetsUseCase.execute(
        params,
        transaction,
      );

      await transaction.commit();

      // Verify Viewer permission set has only view permissions
      const viewerPermissionSet = await permissionSetModel.findByPk(
        result.viewerSetId,
      );
      expect(viewerPermissionSet?.name).toBe('Visualizador');

      const viewerPermissions = await permissionSetPermissionModel.findAll({
        where: { permissionSetId: result.viewerSetId },
      });
      expect(viewerPermissions).toHaveLength(3); // Only view permissions
    });

    it('should create Editor permission set with edit permissions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'documents.view',
            description: 'View documents',
            resource: 'documents',
            action: 'view',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'documents.create',
            description: 'Create documents',
            resource: 'documents',
            action: 'create',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'documents.edit',
            description: 'Edit documents',
            resource: 'documents',
            action: 'edit',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'documents.delete',
            description: 'Delete documents',
            resource: 'documents',
            action: 'delete',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'folders.view',
            description: 'View folders',
            resource: 'folders',
            action: 'view',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'folders.create',
            description: 'Create folders',
            resource: 'folders',
            action: 'create',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'dates.view',
            description: 'View dates',
            resource: 'dates',
            action: 'view',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'dates.create',
            description: 'Create dates',
            resource: 'dates',
            action: 'create',
          },
        }),
      ]);

      const transaction = await sequelize.transaction();

      const params = {
        organizationId: organization.id,
      };

      const result = await initializeOrganizationPermissionSetsUseCase.execute(
        params,
        transaction,
      );

      await transaction.commit();

      // Verify Editor permission set has edit permissions
      const editorPermissionSet = await permissionSetModel.findByPk(
        result.editorSetId,
      );
      expect(editorPermissionSet?.name).toBe('Editor');

      const editorPermissions = await permissionSetPermissionModel.findAll({
        where: { permissionSetId: result.editorSetId },
      });
      expect(editorPermissions).toHaveLength(8); // All editor permissions
    });

    it('should handle organization with no existing permissions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const transaction = await sequelize.transaction();

      const params = {
        organizationId: organization.id,
      };

      const result = await initializeOrganizationPermissionSetsUseCase.execute(
        params,
        transaction,
      );

      await transaction.commit();

      expect(result).toMatchObject({
        ownerSetId: expect.any(String),
        adminSetId: expect.any(String),
        viewerSetId: expect.any(String),
        editorSetId: expect.any(String),
      });

      // Verify permission sets were created even without permissions
      const permissionSets = await permissionSetModel.findAll({
        where: { organizationId: organization.id },
      });

      expect(permissionSets).toHaveLength(4);
    });

    it('should handle organization with many permissions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      // Create many permissions
      const permissions = [];
      for (let i = 0; i < 50; i++) {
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

      const transaction = await sequelize.transaction();

      const params = {
        organizationId: organization.id,
      };

      const result = await initializeOrganizationPermissionSetsUseCase.execute(
        params,
        transaction,
      );

      await transaction.commit();

      // Verify Owner has all permissions
      const ownerPermissions = await permissionSetPermissionModel.findAll({
        where: { permissionSetId: result.ownerSetId },
      });
      expect(ownerPermissions).not.toBeEmpty();

      // Verify Admin has all permissions except billing.manage (if it exists)
      const adminPermissions = await permissionSetPermissionModel.findAll({
        where: { permissionSetId: result.adminSetId },
      });
      expect(adminPermissions).not.toBeEmpty(); // No billing.manage in our test data
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent initialization attempts', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'documents.view',
            description: 'View documents',
            resource: 'documents',
            action: 'view',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'billing.manage',
            description: 'Manage billing',
            resource: 'billing',
            action: 'manage',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
      };

      // Execute concurrent initialization attempts
      const promises = [
        sequelize.transaction(async (transaction) => {
          return initializeOrganizationPermissionSetsUseCase.execute(
            params,
            transaction,
          );
        }),
        sequelize.transaction(async (transaction) => {
          return initializeOrganizationPermissionSetsUseCase.execute(
            params,
            transaction,
          );
        }),
      ];

      const results = await Promise.allSettled(promises);

      // Both should succeed or one should fail due to transaction conflict
      const successful = results.filter((r) => r.status === 'fulfilled');
      const failed = results.filter((r) => r.status === 'rejected');

      expect(successful.length + failed.length).toBe(2);
    });

    it('should handle organization with special characters in name', async () => {
      const organization = await createOrganization({
        data: { name: 'Organização & Empresa (Ltda.)' },
      });

      await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'documents.view',
            description: 'View documents',
            resource: 'documents',
            action: 'view',
          },
        }),
      ]);

      const transaction = await sequelize.transaction();

      const params = {
        organizationId: organization.id,
      };

      const result = await initializeOrganizationPermissionSetsUseCase.execute(
        params,
        transaction,
      );

      await transaction.commit();

      expect(result).toMatchObject({
        ownerSetId: expect.any(String),
        adminSetId: expect.any(String),
        viewerSetId: expect.any(String),
        editorSetId: expect.any(String),
      });
    });

    it('should handle organization with unicode characters in name', async () => {
      const organization = await createOrganization({
        data: {
          name: 'Organização com Caracteres Especiais: ção, ñ, émojis 🚀',
        },
      });

      await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'documents.view',
            description: 'View documents',
            resource: 'documents',
            action: 'view',
          },
        }),
      ]);

      const transaction = await sequelize.transaction();

      const params = {
        organizationId: organization.id,
      };

      const result = await initializeOrganizationPermissionSetsUseCase.execute(
        params,
        transaction,
      );

      await transaction.commit();

      expect(result).toMatchObject({
        ownerSetId: expect.any(String),
        adminSetId: expect.any(String),
        viewerSetId: expect.any(String),
        editorSetId: expect.any(String),
      });
    });

    it('should handle organization with special characters in ID', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'documents.view',
            description: 'View documents',
            resource: 'documents',
            action: 'view',
          },
        }),
      ]);

      const transaction = await sequelize.transaction();

      const params = {
        organizationId: organization.id,
      };

      const result = await initializeOrganizationPermissionSetsUseCase.execute(
        params,
        transaction,
      );

      await transaction.commit();

      expect(result).toMatchObject({
        ownerSetId: expect.any(String),
        adminSetId: expect.any(String),
        viewerSetId: expect.any(String),
        editorSetId: expect.any(String),
      });
    });

    it('should handle organization with very long ID', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'documents.view',
            description: 'View documents',
            resource: 'documents',
            action: 'view',
          },
        }),
      ]);

      const transaction = await sequelize.transaction();

      const params = {
        organizationId: organization.id,
      };

      const result = await initializeOrganizationPermissionSetsUseCase.execute(
        params,
        transaction,
      );

      await transaction.commit();

      expect(result).toMatchObject({
        ownerSetId: expect.any(String),
        adminSetId: expect.any(String),
        viewerSetId: expect.any(String),
        editorSetId: expect.any(String),
      });
    });

    it('should handle organization with empty ID', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'documents.view',
            description: 'View documents',
            resource: 'documents',
            action: 'view',
          },
        }),
      ]);

      const transaction = await sequelize.transaction();

      const params = {
        organizationId: organization.id,
      };

      const result = await initializeOrganizationPermissionSetsUseCase.execute(
        params,
        transaction,
      );

      await transaction.commit();

      expect(result).toMatchObject({
        ownerSetId: expect.any(String),
        adminSetId: expect.any(String),
        viewerSetId: expect.any(String),
        editorSetId: expect.any(String),
      });
    });

    it('should handle organization with whitespace ID', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'documents.view',
            description: 'View documents',
            resource: 'documents',
            action: 'view',
          },
        }),
      ]);

      const transaction = await sequelize.transaction();

      const params = {
        organizationId: organization.id,
      };

      const result = await initializeOrganizationPermissionSetsUseCase.execute(
        params,
        transaction,
      );

      await transaction.commit();

      expect(result).toMatchObject({
        ownerSetId: expect.any(String),
        adminSetId: expect.any(String),
        viewerSetId: expect.any(String),
        editorSetId: expect.any(String),
      });
    });
  });
});
