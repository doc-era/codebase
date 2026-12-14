import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { DeletePermissionSetUseCase } from './delete-permission-set.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createOrganizationPermissionSet } from '../../../../tests/factories/organizationPermissionSet.factory';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('DeletePermissionSetUseCase', () => {
  let module: TestingModule;
  let deletePermissionSetUseCase: DeletePermissionSetUseCase;
  let sequelize: Sequelize;
  let permissionSetModel: typeof OrganizationPermissionSet;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [DeletePermissionSetUseCase],
    }).compile();

    deletePermissionSetUseCase = module.get<DeletePermissionSetUseCase>(
      DeletePermissionSetUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    permissionSetModel = sequelize.models
      .OrganizationPermissionSet as typeof OrganizationPermissionSet;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should delete custom permission set', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Custom Role',
          description: 'Custom role permissions',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      const result = await deletePermissionSetUseCase.execute(params);

      expect(result).toMatchObject({
        success: true,
      });

      // Verify permission set was soft deleted
      const deletedPermissionSet = await permissionSetModel.findByPk(
        permissionSet.id,
        {
          paranoid: false,
        },
      );
      expect(deletedPermissionSet).toBeDefined();
      expect(deletedPermissionSet?.deletedAt).toBeDefined();

      // Verify permission set is not found in normal query
      const normalQuery = await permissionSetModel.findByPk(permissionSet.id);
      expect(normalQuery).toBeNull();
    });

    it('should delete permission set with special characters in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Admin & Manager (Senior)',
          description: 'Admin and Manager permissions',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      const result = await deletePermissionSetUseCase.execute(params);

      expect(result.success).toBe(true);
    });

    it('should delete permission set with unicode characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Administrador & Gerenciador',
          description: 'Permissões de administrador e gerenciador',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      const result = await deletePermissionSetUseCase.execute(params);

      expect(result.success).toBe(true);
    });

    it('should handle multiple permission set deletions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSets = await Promise.all([
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Role1',
            description: 'Role 1 permissions',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Role2',
            description: 'Role 2 permissions',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Role3',
            description: 'Role 3 permissions',
          },
        }),
      ]);

      for (const permissionSet of permissionSets) {
        const params = {
          organizationId: organization.id,
          permissionSetId: permissionSet.id,
        };

        const result = await deletePermissionSetUseCase.execute(params);
        expect(result.success).toBe(true);
      }

      // Verify all permission sets were deleted
      const remainingPermissionSets = await permissionSetModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(remainingPermissionSets).toHaveLength(0);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when permission set not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: randomUUID(),
      };

      await expect(
        deletePermissionSetUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.invitations.permissionSetNotFound',
      });
    });

    it('should throw error when permission set belongs to different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization: organization1,
        data: {
          name: 'Custom Role',
          description: 'Custom role permissions',
        },
      });

      const params = {
        organizationId: organization2.id, // Different organization
        permissionSetId: permissionSet.id,
      };

      await expect(
        deletePermissionSetUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.invitations.permissionSetNotFound',
      });
    });

    it('should throw error when trying to delete default Owner permission set', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Owner',
          description: 'Owner permissions',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      await expect(
        deletePermissionSetUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.organizations.permissionSets.cannotDeleteDefault',
        params: { name: 'Owner' },
      });
    });

    it('should throw error when trying to delete default Admin permission set', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Admin',
          description: 'Admin permissions',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      await expect(
        deletePermissionSetUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.organizations.permissionSets.cannotDeleteDefault',
        params: { name: 'Admin' },
      });
    });

    it('should throw error when trying to delete default Member permission set', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Member',
          description: 'Member permissions',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      await expect(
        deletePermissionSetUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.organizations.permissionSets.cannotDeleteDefault',
        params: { name: 'Member' },
      });
    });

    it.each(['Proprietário', 'Administrador', 'Visualizador', 'Editor'])(
      'should throw error when trying to delete the default %s permission set',
      async (name) => {
        const organization = await createOrganization({
          data: { name: generateUniqueOrgName() },
        });

        const permissionSet = await createOrganizationPermissionSet({
          organization,
          data: { name, description: `${name} permissions` },
        });

        await expect(
          deletePermissionSetUseCase.execute({
            organizationId: organization.id,
            permissionSetId: permissionSet.id,
          }),
        ).rejects.toMatchObject({
          status: 400,
          code: 'errors.organizations.permissionSets.cannotDeleteDefault',
          params: { name: name },
        });
      },
    );

    it('should throw error when organization ID is invalid format', async () => {
      const params = {
        organizationId: randomUUID(),
        permissionSetId: randomUUID(),
      };

      await expect(
        deletePermissionSetUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.invitations.permissionSetNotFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle case sensitivity in default permission set names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'owner', // Lowercase
          description: 'Owner permissions',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      // Should succeed because case doesn't match exactly
      const result = await deletePermissionSetUseCase.execute(params);
      expect(result.success).toBe(true);
    });

    it('should handle permission set with whitespace name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: '   ',
          description: 'Whitespace name permission set',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      const result = await deletePermissionSetUseCase.execute(params);
      expect(result.success).toBe(true);
    });

    it('should handle transaction rollback on error', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Owner', // This will cause an error
          description: 'Owner permissions',
        },
      });

      const beforeCount = await permissionSetModel.count();

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      await expect(
        deletePermissionSetUseCase.execute(params),
      ).rejects.toThrow();

      // Verify permission set was not deleted
      const afterCount = await permissionSetModel.count();
      expect(afterCount).toBe(beforeCount);

      // Verify permission set still exists
      const existingPermissionSet = await permissionSetModel.findByPk(
        permissionSet.id,
      );
      expect(existingPermissionSet).toBeDefined();
    });

    it('should handle permission set with special characters in description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Special Role',
          description:
            'Role with special characters: @#$%^&*()_+-=[]{}|;:,.<>?',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      const result = await deletePermissionSetUseCase.execute(params);
      expect(result.success).toBe(true);
    });

    it('should handle permission set with unicode characters in description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Unicode Role',
          description: 'Role with unicode characters: ção, ñ, émojis 🚀',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      const result = await deletePermissionSetUseCase.execute(params);
      expect(result.success).toBe(true);
    });

    it('should handle permission set with empty description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Empty Description Role',
          description: '',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      const result = await deletePermissionSetUseCase.execute(params);
      expect(result.success).toBe(true);
    });
  });
});
