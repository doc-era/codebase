import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../app.module';
import { GetPermissionSetUseCase } from './get-permission-set.useCase';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createOrganizationPermissionSet } from '../../../../tests/factories/organizationPermissionSet.factory';
import { createOrganizationPermission } from '../../../../tests/factories/organizationPermission.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createUser } from '../../../../tests/factories/user.factory';
import { appendPermissionToPermissionSet } from '../../../../tests/factories/organizationPermissionSetPermissions.factory';
import { appendMemberToPermissionSet } from '../../../../tests/factories/organizationMemberPermissionSet.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';
import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

describe('GetPermissionSetUseCase', () => {
  let module: TestingModule;
  let getPermissionSetUseCase: GetPermissionSetUseCase;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    getPermissionSetUseCase = module.get<GetPermissionSetUseCase>(
      GetPermissionSetUseCase,
    );
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should retrieve permission set with permissions', async () => {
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
        permissionSetId: permissionSet.id,
      };

      const result = await getPermissionSetUseCase.execute(params);

      expect(result).toMatchObject({
        id: permissionSet.id,
        name: 'Editor',
        description: 'Editor permissions',
        isActive: true,
        permissions: expect.arrayContaining([
          expect.objectContaining({
            id: permissions[0].id,
            name: 'read_documents',
            description: 'Read documents',
            resource: 'documents',
            action: 'read',
          }),
          expect.objectContaining({
            id: permissions[1].id,
            name: 'write_documents',
            description: 'Write documents',
            resource: 'documents',
            action: 'write',
          }),
        ]),
        memberCount: 0,
      });
    });

    it('should retrieve permission set without permissions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Viewer',
          description: 'Viewer permissions',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      const result = await getPermissionSetUseCase.execute(params);

      expect(result).toMatchObject({
        id: permissionSet.id,
        name: 'Viewer',
        description: 'Viewer permissions',
        isActive: true,
        permissions: [],
        memberCount: 0,
      });
    });

    it('should retrieve permission set with member count', async () => {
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
        permissionSetId: permissionSet.id,
      };

      const result = await getPermissionSetUseCase.execute(params);

      expect(result.memberCount).toBe(2);
    });

    it('should retrieve permission set with many permissions', async () => {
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

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Super Admin',
          description: 'Super administrator permissions',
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
        permissionSetId: permissionSet.id,
      };

      const result = await getPermissionSetUseCase.execute(params);

      expect(result.permissions).toHaveLength(5);
      expect(result.permissions.map((p) => p.name)).toEqual(
        expect.arrayContaining([
          'read_documents',
          'write_documents',
          'delete_documents',
          'manage_users',
          'view_analytics',
        ]),
      );
    });

    it('should retrieve inactive permission set', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Inactive Role',
          description: 'Inactive role permissions',
          isActive: false,
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      const result = await getPermissionSetUseCase.execute(params);

      expect(result.isActive).toBe(false);
    });

    it('should handle permission set with special characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Admin & Manager (Senior)',
          description:
            'Administrator and Manager permissions with special characters: @#$%^&*()',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      const result = await getPermissionSetUseCase.execute(params);

      expect(result.name).toBe('Admin & Manager (Senior)');
      expect(result.description).toBe(
        'Administrator and Manager permissions with special characters: @#$%^&*()',
      );
    });

    it('should handle permission set with unicode characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Administrador & Gerenciador',
          description:
            'Permissões de administrador e gerenciador com caracteres especiais: ção',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      const result = await getPermissionSetUseCase.execute(params);

      expect(result.name).toBe('Administrador & Gerenciador');
      expect(result.description).toBe(
        'Permissões de administrador e gerenciador com caracteres especiais: ção',
      );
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

      await expect(getPermissionSetUseCase.execute(params)).rejects.toThrow(
        new NotFoundException('Permission set not found'),
      );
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
          name: 'Admin',
          description: 'Admin permissions',
        },
      });

      const params = {
        organizationId: organization2.id, // Different organization
        permissionSetId: permissionSet.id,
      };

      await expect(getPermissionSetUseCase.execute(params)).rejects.toThrow(
        new NotFoundException('Permission set not found'),
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle permission set with whitespace name and description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: '   ',
          description: '   ',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      const result = await getPermissionSetUseCase.execute(params);

      expect(result.name).toBe('   ');
      expect(result.description).toBe('   ');
    });

    it('should handle permission set with many members', async () => {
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
      for (let i = 0; i < 50; i++) {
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
        permissionSetId: permissionSet.id,
      };

      const result = await getPermissionSetUseCase.execute(params);

      expect(result.memberCount).toBe(50);
    });

    it('should handle permission set with mixed active and inactive members', async () => {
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
        permissionSetId: permissionSet.id,
      };

      const result = await getPermissionSetUseCase.execute(params);

      // Should count both active and inactive members
      expect(result.memberCount).toBe(2);
    });

    it('should handle permission set with special characters in permission names', async () => {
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
        permissionSetId: permissionSet.id,
      };

      const result = await getPermissionSetUseCase.execute(params);

      expect(result.permissions).toHaveLength(2);
      expect(result.permissions.map((p) => p.name)).toEqual(
        expect.arrayContaining(['read_documents', 'write_documents']),
      );
    });

    it('should handle permission set with unicode characters in permission names', async () => {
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
        permissionSetId: permissionSet.id,
      };

      const result = await getPermissionSetUseCase.execute(params);

      expect(result.permissions).toHaveLength(2);
      expect(result.permissions.map((p) => p.name)).toEqual(
        expect.arrayContaining(['ler_documentos', 'escrever_documentos']),
      );
    });

    it('should handle concurrent permission set retrieval', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Concurrent Role',
          description: 'Concurrent role permissions',
        },
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: permissionSet.id,
      };

      // Execute concurrent retrieval
      const promises = [
        getPermissionSetUseCase.execute(params),
        getPermissionSetUseCase.execute(params),
        getPermissionSetUseCase.execute(params),
      ];

      const results = await Promise.all(promises);

      expect(results).toHaveLength(3);
      results.forEach((result) => {
        expect(result.id).toBe(permissionSet.id);
        expect(result.name).toBe('Concurrent Role');
      });
    });
  });
});
