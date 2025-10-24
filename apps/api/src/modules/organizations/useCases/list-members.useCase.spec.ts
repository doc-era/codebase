import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../app.module';
import { ListMembersUseCase } from './list-members.useCase';
import { createUser } from '../../../../tests/factories/user.factory';
import { createOrganization } from '../../../../tests/factories/organization.factory';
import { createOrganizationMember } from '../../../../tests/factories/organizationMember.factory';
import { createOrganizationPermissionSet } from '../../../../tests/factories/organizationPermissionSet.factory';
import { appendMemberToPermissionSet } from '../../../../tests/factories/organizationMemberPermissionSet.factory';
import { generateUniqueEmail } from '../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../tests/helpers/organization';

describe('ListMembersUseCase', () => {
  let module: TestingModule;
  let listMembersUseCase: ListMembersUseCase;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    listMembersUseCase = module.get<ListMembersUseCase>(ListMembersUseCase);
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all members with pagination', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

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
        createUser({
          data: {
            email: generateUniqueEmail('user3'),
            firstName: 'Bob',
            lastName: 'Johnson',
          },
        }),
      ]);

      await Promise.all(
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

      const params = {
        organizationId: organization.id,
        page: 1,
        limit: 2,
      };

      const result = await listMembersUseCase.execute(params);

      expect(result.data).toHaveLength(2);
      expect(result.pagination).toMatchObject({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });

    it('should search members by name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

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
        createUser({
          data: {
            email: generateUniqueEmail('user3'),
            firstName: 'John',
            lastName: 'Wilson',
          },
        }),
      ]);

      await Promise.all(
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

      const params = {
        organizationId: organization.id,
        search: 'John',
      };

      const result = await listMembersUseCase.execute(params);

      expect(result.data).toHaveLength(2);
      expect(result.data.map((m) => m.user.firstName)).toEqual([
        'John',
        'John',
      ]);
    });

    it('should search members by email', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const firstUserEmail = generateUniqueEmail('user1').toLowerCase();
      const secondUserEmail = generateUniqueEmail('user1').toLowerCase();
      const thirdUserEmail = generateUniqueEmail('user3').toLowerCase();

      const users = await Promise.all([
        createUser({
          data: {
            email: firstUserEmail,
            firstName: 'John',
            lastName: 'Doe',
          },
        }),
        createUser({
          data: {
            email: secondUserEmail,
            firstName: 'Jane',
            lastName: 'Smith',
          },
        }),
        createUser({
          data: {
            email: thirdUserEmail,
            firstName: 'John',
            lastName: 'Wilson',
          },
        }),
      ]);

      await Promise.all(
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

      const params = {
        organizationId: organization.id,
        search: 'user1',
      };

      const result = await listMembersUseCase.execute(params);

      expect(result.data).toHaveLength(2);
      expect(result.data.map((m) => m.user.email)).toEqual(
        expect.arrayContaining([firstUserEmail, secondUserEmail]),
      );
    });

    it('should filter members by active status', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const users = await Promise.all([
        createUser({
          data: {
            email: generateUniqueEmail('user1'),
            firstName: 'Active',
            lastName: 'User',
          },
        }),
        createUser({
          data: {
            email: generateUniqueEmail('user2'),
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

      // Test active filter
      const activeParams = {
        organizationId: organization.id,
        isActive: true,
      };

      const activeResult = await listMembersUseCase.execute(activeParams);
      expect(activeResult.data).toHaveLength(1);
      expect(activeResult.data[0].id).toBe(activeMember.id);
      expect(activeResult.data[0].isActive).toBe(true);

      // Test inactive filter
      const inactiveParams = {
        organizationId: organization.id,
        isActive: false,
      };

      const inactiveResult = await listMembersUseCase.execute(inactiveParams);
      expect(inactiveResult.data).toHaveLength(1);
      expect(inactiveResult.data[0].id).toBe(inactiveMember.id);
      expect(inactiveResult.data[0].isActive).toBe(false);
    });

    it('should filter members by permission set', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const users = await Promise.all([
        createUser({
          data: {
            email: generateUniqueEmail('user1'),
            firstName: 'Admin',
            lastName: 'User',
          },
        }),
        createUser({
          data: {
            email: generateUniqueEmail('user2'),
            firstName: 'Member',
            lastName: 'User',
          },
        }),
      ]);

      const adminPermissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Admin',
          description: 'Admin permissions',
        },
      });

      const memberPermissionSet = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Member',
          description: 'Member permissions',
        },
      });

      const adminMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: users[0].id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const memberMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: users[1].id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      await appendMemberToPermissionSet({
        member: adminMember,
        permissionSet: adminPermissionSet,
      });

      await appendMemberToPermissionSet({
        member: memberMember,
        permissionSet: memberPermissionSet,
      });

      const params = {
        organizationId: organization.id,
        permissionSetId: adminPermissionSet.id,
      };

      const result = await listMembersUseCase.execute(params);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].id).toBe(adminMember.id);
      expect(result.data[0].permissionSets).toHaveLength(1);
      expect(result.data[0].permissionSets[0].id).toBe(adminPermissionSet.id);
    });

    it('should sort members by different fields', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const users = await Promise.all([
        createUser({
          data: {
            email: generateUniqueEmail('user1'),
            firstName: 'Alice',
            lastName: 'Anderson',
          },
        }),
        createUser({
          data: {
            email: generateUniqueEmail('user2'),
            firstName: 'Bob',
            lastName: 'Brown',
          },
        }),
        createUser({
          data: {
            email: generateUniqueEmail('user3'),
            firstName: 'Charlie',
            lastName: 'Clark',
          },
        }),
      ]);

      await Promise.all(
        users.map((user, index) =>
          createOrganizationMember({
            data: {
              organizationId: organization.id,
              userId: user.id,
              isActive: true,
              joinedAt: new Date(Date.now() - index * 1000), // Different join times
            },
          }),
        ),
      );

      // Test sorting by firstName
      const firstNameParams = {
        organizationId: organization.id,
        sortBy: 'firstName',
        sortOrder: 'ASC' as const,
      };

      const firstNameResult = await listMembersUseCase.execute(firstNameParams);
      expect(firstNameResult.data.map((m) => m.user.firstName)).toEqual([
        'Alice',
        'Bob',
        'Charlie',
      ]);

      // Test sorting by lastName
      const lastNameParams = {
        organizationId: organization.id,
        sortBy: 'lastName',
        sortOrder: 'DESC' as const,
      };

      const lastNameResult = await listMembersUseCase.execute(lastNameParams);
      expect(lastNameResult.data.map((m) => m.user.lastName)).toEqual([
        'Clark',
        'Brown',
        'Anderson',
      ]);

      // Test sorting by joinedAt
      const joinedAtParams = {
        organizationId: organization.id,
        sortBy: 'joinedAt',
        sortOrder: 'ASC' as const,
      };

      const joinedAtResult = await listMembersUseCase.execute(joinedAtParams);
      expect(joinedAtResult.data.map((m) => m.user.firstName)).toEqual([
        'Charlie',
        'Bob',
        'Alice',
      ]);
    });

    it('should include member permission sets', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'John',
          lastName: 'Doe',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const permissionSet1 = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Admin',
          description: 'Admin permissions',
        },
      });

      const permissionSet2 = await createOrganizationPermissionSet({
        organization,
        data: {
          name: 'Editor',
          description: 'Editor permissions',
        },
      });

      await appendMemberToPermissionSet({
        member,
        permissionSet: permissionSet1,
      });

      await appendMemberToPermissionSet({
        member,
        permissionSet: permissionSet2,
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listMembersUseCase.execute(params);

      expect(result.data).toHaveLength(1);
      const memberData = result.data[0];

      expect(memberData.permissionSets).toHaveLength(2);
      expect(memberData.permissionSets.map((ps) => ps.name)).toEqual(
        expect.arrayContaining(['Admin', 'Editor']),
      );
    });

    it('should handle members with no permission sets', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'John',
          lastName: 'Doe',
        },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listMembersUseCase.execute(params);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].permissionSets).toHaveLength(0);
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

      const result = await listMembersUseCase.execute(params);

      expect(result.data).toHaveLength(0);
      expect(result.pagination).toMatchObject({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
      });
    });

    it('should handle large number of members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      // Create many members
      const users = [];
      for (let i = 0; i < 25; i++) {
        const user = await createUser({
          data: {
            email: generateUniqueEmail(`user${i}`),
            firstName: `User${i}`,
            lastName: 'Test',
          },
        });
        users.push(user);
      }

      await Promise.all(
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

      const params = {
        organizationId: organization.id,
        page: 1,
        limit: 10,
      };

      const result = await listMembersUseCase.execute(params);

      expect(result.data).toHaveLength(10);
      expect(result.pagination).toMatchObject({
        page: 1,
        limit: 10,
        total: 25,
        totalPages: 3,
      });
    });

    it('should handle members with special characters in names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const users = await Promise.all([
        createUser({
          data: {
            email: generateUniqueEmail('user1'),
            firstName: 'José',
            lastName: 'González',
          },
        }),
        createUser({
          data: {
            email: generateUniqueEmail('user2'),
            firstName: 'François',
            lastName: 'Müller',
          },
        }),
        createUser({
          data: {
            email: generateUniqueEmail('user3'),
            firstName: '李李李',
            lastName: '王王王',
          },
        }),
      ]);

      await Promise.all(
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

      const params = {
        organizationId: organization.id,
      };

      const result = await listMembersUseCase.execute(params);

      expect(result.data).toHaveLength(3);
      expect(result.data.map((m) => m.user.firstName)).toEqual(
        expect.arrayContaining(['José', 'François', '李李李']),
      );
    });

    it('should handle members with very long names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const longName = 'A'.repeat(100);
      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: longName,
          lastName: longName,
        },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listMembersUseCase.execute(params);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].user.firstName).toBe(longName);
      expect(result.data[0].user.lastName).toBe(longName);
    });

    it('should handle case insensitive search', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const firstUserEmail = generateUniqueEmail('user1').toUpperCase();
      const secondUserEmail = generateUniqueEmail('user2').toLowerCase();

      const users = await Promise.all([
        createUser({
          data: {
            email: firstUserEmail,
            firstName: 'JOHN',
            lastName: 'DOE',
          },
        }),
        createUser({
          data: {
            email: secondUserEmail,
            firstName: 'jane',
            lastName: 'smith',
          },
        }),
      ]);

      await Promise.all(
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

      const params = {
        organizationId: organization.id,
        search: 'user1',
      };

      const result = await listMembersUseCase.execute(params);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].user.firstName).toBe('JOHN');
    });

    it('should handle partial matches in search', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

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
            firstName: 'Johnny',
            lastName: 'Smith',
          },
        }),
        createUser({
          data: {
            email: generateUniqueEmail('user3'),
            firstName: 'Jane',
            lastName: 'Albert',
          },
        }),
      ]);

      await Promise.all(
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

      const params = {
        organizationId: organization.id,
        search: 'john',
      };

      const result = await listMembersUseCase.execute(params);

      expect(result.data).toHaveLength(2);
      expect(result.data.map((m) => m.user.firstName)).toEqual(
        expect.arrayContaining(['John', 'Johnny']),
      );
    });

    it('should handle members with multiple permission sets', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'John',
          lastName: 'Doe',
        },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const permissionSets = await Promise.all([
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

      for (const permissionSet of permissionSets) {
        await appendMemberToPermissionSet({
          member,
          permissionSet,
        });
      }

      const params = {
        organizationId: organization.id,
      };

      const result = await listMembersUseCase.execute(params);

      expect(result.data).toHaveLength(1);
      expect(result.data[0].permissionSets).toHaveLength(3);
      expect(result.data[0].permissionSets.map((ps) => ps.name)).toEqual(
        expect.arrayContaining(['Admin', 'Editor', 'Viewer']),
      );
    });

    it('should handle concurrent member creation', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const users = await Promise.all([
        createUser({
          data: {
            email: generateUniqueEmail('user1'),
            firstName: 'User1',
            lastName: 'Test',
          },
        }),
        createUser({
          data: {
            email: generateUniqueEmail('user2'),
            firstName: 'User2',
            lastName: 'Test',
          },
        }),
        createUser({
          data: {
            email: generateUniqueEmail('user3'),
            firstName: 'User3',
            lastName: 'Test',
          },
        }),
      ]);

      // Create members concurrently
      await Promise.all(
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

      const params = {
        organizationId: organization.id,
      };

      const result = await listMembersUseCase.execute(params);

      expect(result.data).toHaveLength(3);
      expect(result.data.map((m) => m.user.firstName)).toEqual(
        expect.arrayContaining(['User1', 'User2', 'User3']),
      );
    });
  });
});
