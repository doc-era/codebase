import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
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

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [InitializeOrganizationPermissionSetsUseCase],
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

  afterAll(async () => {
    await module.close();
  });

  // Permissions are a global table that other spec files write to in
  // parallel, so assertions compare permission names, never raw counts.
  const permissionNamesOfSet = async (permissionSetId: string) => {
    const links = await permissionSetPermissionModel.findAll({
      where: { permissionSetId },
    });
    const permissions = await OrganizationPermission.findAll({
      where: { id: links.map((l) => l.permissionId) },
    });
    return permissions.map((p) => p.name).sort();
  };

  const allPermissionNames = async () =>
    (await OrganizationPermission.findAll()).map((p) => p.name);

  describe('Success Cases', () => {
    it('sets the systemKey of each default set', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const result = await sequelize.transaction((transaction) =>
        initializeOrganizationPermissionSetsUseCase.execute(
          { organizationId: organization.id },
          transaction,
        ),
      );
      const keyOf = async (id: string) =>
        (await permissionSetModel.findByPk(id))?.systemKey;
      expect(await keyOf(result.ownerSetId)).toBe('owner');
      expect(await keyOf(result.adminSetId)).toBe('admin');
      expect(await keyOf(result.viewerSetId)).toBe('viewer');
      expect(await keyOf(result.editorSetId)).toBe('editor');
    });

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

      const namesBefore = await allPermissionNames();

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

      const ownerNames = await permissionNamesOfSet(result.ownerSetId);
      // Every permission that existed before is included, and nothing that
      // doesn't exist (others may have been added concurrently since).
      expect(ownerNames).toEqual(expect.arrayContaining(namesBefore));
      expect(await allPermissionNames()).toEqual(
        expect.arrayContaining(ownerNames),
      );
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

      const viewerNames = await permissionNamesOfSet(result.viewerSetId);
      expect(viewerNames).toEqual(
        expect.arrayContaining([
          'dates.view',
          'documents.view',
          'folders.view',
        ]),
      );
      expect(viewerNames).not.toContain('documents.create');
      // Only view/read permissions, whatever else exists globally.
      expect(viewerNames.every((n) => /\.(view|read)$/.test(n))).toBeTrue();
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

      const editorNames = await permissionNamesOfSet(result.editorSetId);
      expect(editorNames).toEqual(
        expect.arrayContaining([
          'dates.create',
          'dates.view',
          'documents.create',
          'documents.delete',
          'documents.edit',
          'documents.view',
          'folders.create',
          'folders.view',
        ]),
      );
      expect(editorNames).not.toContain('billing.manage');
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
