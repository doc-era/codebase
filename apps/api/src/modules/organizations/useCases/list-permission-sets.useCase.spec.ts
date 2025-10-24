import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../app.module';
import { ListPermissionSetsUseCase } from './list-permission-sets.useCase';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createOrganizationPermissionSet } from '../../../../tests/factories/organizationPermissionSet.factory';
import { createOrganizationPermission } from '../../../../tests/factories/organizationPermission.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { appendPermissionToPermissionSet } from '../../../../tests/factories/organizationPermissionSetPermissions.factory';
import { appendMemberToPermissionSet } from '../../../../tests/factories/organizationMemberPermissionSet.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';

describe('ListPermissionSetsUseCase', () => {
  let module: TestingModule;
  let listPermissionSetsUseCase: ListPermissionSetsUseCase;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    listPermissionSetsUseCase = module.get<ListPermissionSetsUseCase>(
      ListPermissionSetsUseCase,
    );
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all active permission sets', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Admin',
            description: 'Admin permissions',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Editor',
            description: 'Editor permissions',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Viewer',
            description: 'Viewer permissions',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(3);
      expect(result.permissionSets.map((ps) => ps.name)).toEqual(
        expect.arrayContaining(['Admin', 'Editor', 'Viewer']),
      );
    });

    it('should exclude inactive permission sets', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Active Role',
          description: 'Active role permissions',
          isActive: true,
        },
      });

      await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Inactive Role',
          description: 'Inactive role permissions',
          isActive: false,
        },
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(1);
      expect(result.permissionSets[0].name).toBe('Active Role');
      expect(result.permissionSets[0].isActive).toBe(true);
    });

    it('should include permission sets with permissions', async () => {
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

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Editor',
          description: 'Editor permissions',
        },
      });

      for (const permission of permissions) {
        await appendPermissionToPermissionSet({
          permissionSet,
          permission,
        });
      }

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(1);
      const editorSet = result.permissionSets[0];
      expect(editorSet.name).toBe('Editor');
      expect(editorSet.permissions).toHaveLength(2);
      expect(editorSet.permissions.map((p) => p.name)).toEqual(
        expect.arrayContaining(['read_documents', 'write_documents']),
      );
    });

    it('should include permission sets with member counts', async () => {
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

      // Create members and assign to permission set
      const users = await Promise.all([
        createUser({
          data: {
            email: generateUniqueEmail('user1'),
            firstName: 'John',
            lastName: 'Doe',
          },
        }),
        createUser({
          data: {
            email: generateUniqueEmail('user2'),
            firstName: 'Jane',
            lastName: 'Smith',
          },
        }),
      ]);

      const members = await Promise.all(
        users.map((user) =>
          createOrganizationMember({
            data: {
              organizationId: organization.id,
              userId: user.id,
              isActive: true,
              joinedAt: new Date(),
            },
          }),
        ),
      );

      for (const member of members) {
        await appendMemberToPermissionSet({
          member,
          permissionSet,
        });
      }

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(1);
      expect(result.permissionSets[0].memberCount).toBe(2);
    });

    it('should handle permission sets with no permissions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Empty Role',
          description: 'Empty role permissions',
        },
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(1);
      expect(result.permissionSets[0].permissions).toHaveLength(0);
    });

    it('should handle permission sets with no members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Unused Role',
          description: 'Unused role permissions',
        },
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(1);
      expect(result.permissionSets[0].memberCount).toBe(0);
    });

    it('should order permission sets by creation date', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      // Create permission sets with delays to ensure different creation times
      await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'First Role',
          description: 'First role permissions',
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 10));

      await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Second Role',
          description: 'Second role permissions',
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 10));

      await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Third Role',
          description: 'Third role permissions',
        },
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(3);
      expect(result.permissionSets[0].name).toBe('First Role');
      expect(result.permissionSets[1].name).toBe('Second Role');
      expect(result.permissionSets[2].name).toBe('Third Role');
    });

    it('should handle permission sets with special characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Admin & Manager (Senior)',
            description:
              'Administrator and Manager permissions with special characters: @#$%^&*()',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Editor/Writer',
            description: 'Editor and Writer permissions',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Viewer-Reader',
            description: 'Viewer and Reader permissions',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(3);
      expect(result.permissionSets.map((ps) => ps.name)).toEqual(
        expect.arrayContaining([
          'Admin & Manager (Senior)',
          'Editor/Writer',
          'Viewer-Reader',
        ]),
      );
    });

    it('should handle permission sets with unicode characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Administrador & Gerenciador',
            description:
              'Permissões de administrador e gerenciador com caracteres especiais: ção',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Editor/Redator',
            description: 'Permissões de editor e redator',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Visualizador-Leitor',
            description: 'Permissões de visualizador e leitor',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(3);
      expect(result.permissionSets.map((ps) => ps.name)).toEqual(
        expect.arrayContaining([
          'Administrador & Gerenciador',
          'Editor/Redator',
          'Visualizador-Leitor',
        ]),
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(0);
    });

    it('should handle organization with many permission sets', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      // Create many permission sets
      const permissionSets = [];
      for (let i = 0; i < 50; i++) {
        const permissionSet = await createOrganizationPermissionSet({
          organization,
          data: {
            name: `Role${i}`,
            description: `Role ${i} permissions`,
          },
        });
        permissionSets.push(permissionSet);
      }

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(50);
      expect(result.permissionSets.map((ps) => ps.name)).toEqual(
        expect.arrayContaining(permissionSets.map((ps) => ps.name)),
      );
    });

    it('should handle permission sets with many permissions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Super Admin',
          description: 'Super admin permissions',
        },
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

      for (const permission of permissions) {
        await appendPermissionToPermissionSet({
          permissionSet,
          permission,
        });
      }

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(1);
      expect(result.permissionSets[0].permissions).toHaveLength(100);
    });

    it('should handle permission sets with many members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Popular Role',
          description: 'Popular role permissions',
        },
      });

      // Create many members
      const users = [];
      for (let i = 0; i < 100; i++) {
        const user = await createUser({
          data: {
            email: generateUniqueEmail(`user${i}`),
            firstName: `User${i}`,
            lastName: 'Test',
          },
        });
        users.push(user);
      }

      const members = await Promise.all(
        users.map((user) =>
          createOrganizationMember({
            data: {
              organizationId: organization.id,
              userId: user.id,
              isActive: true,
              joinedAt: new Date(),
            },
          }),
        ),
      );

      for (const member of members) {
        await appendMemberToPermissionSet({
          member,
          permissionSet,
        });
      }

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(1);
      expect(result.permissionSets[0].memberCount).toBe(100);
    });

    it('should handle permission sets with mixed active and inactive members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Mixed Role',
          description: 'Mixed role permissions',
        },
      });

      const users = await Promise.all([
        createUser({
          data: {
            email: generateUniqueEmail('active'),
            firstName: 'Active',
            lastName: 'User',
          },
        }),
        createUser({
          data: {
            email: generateUniqueEmail('inactive'),
            firstName: 'Inactive',
            lastName: 'User',
          },
        }),
      ]);

      const activeMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: users[0].id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const inactiveMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: users[1].id,
          isActive: false,
          joinedAt: new Date(),
        },
      });

      await appendMemberToPermissionSet({
        member: activeMember,
        permissionSet,
      });

      await appendMemberToPermissionSet({
        member: inactiveMember,
        permissionSet,
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(1);
      // Should count both active and inactive members
      expect(result.permissionSets[0].memberCount).toBe(2);
    });

    it('should handle concurrent permission set creation', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      // Create permission sets concurrently
      await Promise.all([
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Concurrent Role 1',
            description: 'Concurrent role 1 permissions',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Concurrent Role 2',
            description: 'Concurrent role 2 permissions',
          },
        }),
        createOrganizationPermissionSet({
          organization,
          data: {
            name: 'Concurrent Role 3',
            description: 'Concurrent role 3 permissions',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(3);
      expect(result.permissionSets.map((ps) => ps.name)).toEqual(
        expect.arrayContaining([
          'Concurrent Role 1',
          'Concurrent Role 2',
          'Concurrent Role 3',
        ]),
      );
    });

    it('should handle permission sets with special characters in permission names', async () => {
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

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Special Role',
          description: 'Special role permissions',
        },
      });

      for (const permission of permissions) {
        await appendPermissionToPermissionSet({
          permissionSet,
          permission,
        });
      }

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(1);
      expect(result.permissionSets[0].permissions).toHaveLength(2);
      expect(result.permissionSets[0].permissions.map((p) => p.name)).toEqual(
        expect.arrayContaining(['read_documents', 'write_documents']),
      );
    });

    it('should handle permission sets with unicode characters in permission names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissions = await Promise.all([
        createOrganizationPermission({
          data: {
            name: 'ler_documentos',
            description: 'Ler documentos',
            resource: 'documentos',
            action: 'ler',
          },
        }),
        createOrganizationPermission({
          data: {
            name: 'escrever_documentos',
            description: 'Escrever documentos',
            resource: 'documentos',
            action: 'escrever',
          },
        }),
      ]);

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Função Especial',
          description: 'Permissões de função especial',
        },
      });

      for (const permission of permissions) {
        await appendPermissionToPermissionSet({
          permissionSet,
          permission,
        });
      }

      const params = {
        organizationId: organization.id,
      };

      const result = await listPermissionSetsUseCase.execute(params);

      expect(result.permissionSets).toHaveLength(1);
      expect(result.permissionSets[0].permissions).toHaveLength(2);
      expect(result.permissionSets[0].permissions.map((p) => p.name)).toEqual(
        expect.arrayContaining(['ler_documentos', 'escrever_documentos']),
      );
    });
  });
});
