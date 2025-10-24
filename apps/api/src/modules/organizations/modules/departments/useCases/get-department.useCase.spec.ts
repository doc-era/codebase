import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { GetDepartmentUseCase } from './get-department.useCase';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createOrganizationDepartment } from '../../../../../../tests/factories/organizationDepartment.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { appendMemberToDepartment } from '../../../../../../tests/factories/organizationMemberDepartment.factory';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { generateUniqueDepartmentName } from '../../../../../../tests/helpers/organization';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

describe('GetDepartmentUseCase', () => {
  let module: TestingModule;
  let getDepartmentUseCase: GetDepartmentUseCase;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    getDepartmentUseCase =
      module.get<GetDepartmentUseCase>(GetDepartmentUseCase);
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get department without members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Department without members',
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await getDepartmentUseCase.execute(params);

      expect(result).toMatchObject({
        id: department.id,
        organizationId: organization.id,
        name: department.name,
        description: department.description,
        members: [],
      });
      expect(result.createdAt).toBeDefined();
      expect(result.updatedAt).toBeDefined();
    });

    it('should get department with members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Department with members',
        },
      });

      // Create members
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

      // Assign members to department
      await Promise.all(
        members.map((member) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: department.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await getDepartmentUseCase.execute(params);

      expect(result).toMatchObject({
        id: department.id,
        organizationId: organization.id,
        name: department.name,
        description: department.description,
      });
      expect(result.members).toHaveLength(2);
      expect(result.members.map((m) => m.user.firstName)).toEqual(
        expect.arrayContaining(['John', 'Jane']),
      );
      expect(result.members.map((m) => m.user.lastName)).toEqual(
        expect.arrayContaining(['Doe', 'Smith']),
      );
    });

    it('should get department with multiple members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: 'Department with many members',
        },
      });

      // Create many members
      const users = await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          createUser({
            data: {
              email: generateUniqueEmail(`user${i}`),
              firstName: `User${i}`,
              lastName: `LastName${i}`,
            },
          }),
        ),
      );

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

      // Assign all members to department
      await Promise.all(
        members.map((member) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: department.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await getDepartmentUseCase.execute(params);

      expect(result.members).toHaveLength(10);
      expect(result.members.map((m) => m.user.firstName)).toEqual(
        expect.arrayContaining(
          Array.from({ length: 10 }, (_, i) => `User${i}`),
        ),
      );
    });

    it('should verify user details in response', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
        },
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

      await appendMemberToDepartment({
        memberId: member.id,
        departmentId: department.id,
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await getDepartmentUseCase.execute(params);

      expect(result.members).toHaveLength(1);
      const memberData = result.members[0];
      expect(memberData).toMatchObject({
        id: member.id,
        userId: user.id,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        },
      });
    });

    it('should get department with special characters in name and description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const specialName =
        'Departamento & Financeiro (Ltda.) - Especial: @#$%^&*()';
      const unicodeDescription =
        'Descrição com caracteres especiais: ção, ñ, émojis 🚀';

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: specialName,
          description: unicodeDescription,
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await getDepartmentUseCase.execute(params);

      expect(result.name).toBe(specialName);
      expect(result.description).toBe(unicodeDescription);
    });

    it('should get department with null description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
          description: null,
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await getDepartmentUseCase.execute(params);

      expect(result.description).toBeNull();
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when department not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        departmentId: randomUUID(),
      };

      await expect(getDepartmentUseCase.execute(params)).rejects.toThrow(
        new NotFoundException('Departamento não encontrado'),
      );
    });

    it('should throw error when department not in organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization: organization1,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      const params = {
        organizationId: organization2.id,
        departmentId: department.id,
      };

      await expect(getDepartmentUseCase.execute(params)).rejects.toThrow(
        new NotFoundException('Departamento não encontrado'),
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle department with inactive members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      // Create active and inactive members
      const activeUser = await createUser({
        data: {
          email: generateUniqueEmail('active'),
          firstName: 'Active',
          lastName: 'User',
        },
      });
      const inactiveUser = await createUser({
        data: {
          email: generateUniqueEmail('inactive'),
          firstName: 'Inactive',
          lastName: 'User',
        },
      });

      const activeMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: activeUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const inactiveMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: inactiveUser.id,
          isActive: false,
          joinedAt: new Date(),
        },
      });

      // Assign both members to department
      await appendMemberToDepartment({
        memberId: activeMember.id,
        departmentId: department.id,
      });
      await appendMemberToDepartment({
        memberId: inactiveMember.id,
        departmentId: department.id,
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await getDepartmentUseCase.execute(params);

      // Should return both active and inactive members
      expect(result.members).toHaveLength(2);
      expect(result.members.map((m) => m.user.firstName)).toEqual(
        expect.arrayContaining(['Active', 'Inactive']),
      );
    });

    it('should handle large number of members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      // Create many members
      const users = await Promise.all(
        Array.from({ length: 100 }, (_, i) =>
          createUser({
            data: {
              email: generateUniqueEmail(`user${i}`),
              firstName: `User${i}`,
              lastName: `LastName${i}`,
            },
          }),
        ),
      );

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

      // Assign all members to department
      await Promise.all(
        members.map((member) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: department.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await getDepartmentUseCase.execute(params);

      expect(result.members).toHaveLength(100);
      expect(result.members.map((m) => m.user.firstName)).toEqual(
        expect.arrayContaining(
          Array.from({ length: 100 }, (_, i) => `User${i}`),
        ),
      );
    });

    it('should handle department with members from different organizations', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization: organization1,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      // Create member in organization1
      const user1 = await createUser({
        data: {
          email: generateUniqueEmail('user1'),
          firstName: 'User1',
          lastName: 'LastName1',
        },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user1.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Create member in organization2
      const user2 = await createUser({
        data: {
          email: generateUniqueEmail('user2'),
          firstName: 'User2',
          lastName: 'LastName2',
        },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization2.id,
          userId: user2.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Only assign member1 to department
      await appendMemberToDepartment({
        memberId: member1.id,
        departmentId: department.id,
      });

      const params = {
        organizationId: organization1.id,
        departmentId: department.id,
      };

      const result = await getDepartmentUseCase.execute(params);

      // Should only return member1, not member2
      expect(result.members).toHaveLength(1);
      expect(result.members[0].user.firstName).toBe('User1');
    });

    it('should handle department with members having special characters in names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      const users = await Promise.all([
        createUser({
          data: {
            email: generateUniqueEmail('user1'),
            firstName: 'José',
            lastName: 'da Silva',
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
            lastName: '小明',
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

      // Assign all members to department
      await Promise.all(
        members.map((member) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: department.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await getDepartmentUseCase.execute(params);

      expect(result.members).toHaveLength(3);
      expect(result.members.map((m) => m.user.firstName)).toEqual(
        expect.arrayContaining(['José', 'François', '李李李']),
      );
      expect(result.members.map((m) => m.user.lastName)).toEqual(
        expect.arrayContaining(['da Silva', 'Müller', '小明']),
      );
    });

    it('should handle department with very long name and description', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const longName = 'A'.repeat(100);
      const longDescription = 'B'.repeat(1000);

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: longName,
          description: longDescription,
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await getDepartmentUseCase.execute(params);

      expect(result.name).toBe(longName);
      expect(result.description).toBe(longDescription);
    });

    it('should handle concurrent access to same department', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      // Try to get department concurrently
      const promises = [
        getDepartmentUseCase.execute({
          organizationId: organization.id,
          departmentId: department.id,
        }),
        getDepartmentUseCase.execute({
          organizationId: organization.id,
          departmentId: department.id,
        }),
        getDepartmentUseCase.execute({
          organizationId: organization.id,
          departmentId: department.id,
        }),
      ];

      const results = await Promise.all(promises);

      // All should succeed and return same data
      expect(results).toHaveLength(3);
      results.forEach((result) => {
        expect(result.id).toBe(department.id);
        expect(result.name).toBe(department.name);
      });
    });

    it('should handle department with whitespace in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: '   Department Name   ',
          description: 'Department with whitespace',
        },
      });

      const params = {
        organizationId: organization.id,
        departmentId: department.id,
      };

      const result = await getDepartmentUseCase.execute(params);

      expect(result.name).toBe('   Department Name   ');
      expect(result.description).toBe('Department with whitespace');
    });
  });
});
