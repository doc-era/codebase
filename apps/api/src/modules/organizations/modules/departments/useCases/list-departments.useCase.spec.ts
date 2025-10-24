import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { ListDepartmentsUseCase } from './list-departments.useCase';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createOrganizationDepartment } from '../../../../../../tests/factories/organizationDepartment.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { appendMemberToDepartment } from '../../../../../../tests/factories/organizationMemberDepartment.factory';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { generateUniqueDepartmentName } from '../../../../../../tests/helpers/organization';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { randomUUID } from 'node:crypto';

describe('ListDepartmentsUseCase', () => {
  let module: TestingModule;
  let listDepartmentsUseCase: ListDepartmentsUseCase;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    listDepartmentsUseCase = module.get<ListDepartmentsUseCase>(
      ListDepartmentsUseCase,
    );
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all departments (no filters)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const departments = await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('HR'),
            description: 'Human Resources',
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Finance'),
            description: 'Finance Department',
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('IT'),
            description: 'Information Technology',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(3);
      expect(result.total).toBe(3);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.totalPages).toBe(1);
      expect(result.departments.map((d) => d.name)).toEqual(
        expect.arrayContaining(departments.map((d) => d.name)),
      );
    });

    it('should list departments with pagination', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      // Create 25 departments
      await Promise.all(
        Array.from({ length: 25 }, (_, i) =>
          createOrganizationDepartment({
            organization,
            data: {
              name: generateUniqueDepartmentName(`Dept${i}`),
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        page: 2,
        limit: 10,
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(10);
      expect(result.total).toBe(25);
      expect(result.page).toBe(2);
      expect(result.limit).toBe(10);
      expect(result.totalPages).toBe(3);
    });

    it('should search departments by name (case-insensitive)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('HR Department'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Finance Team'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('IT Support'),
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        search: 'HR',
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(1);
      expect(result.departments[0].name).toContain('HR');
    });

    it('should verify member counts', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department1 = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('HR'),
        },
      });

      const department2 = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('Finance'),
        },
      });

      // Create users and assign to department1
      const users = await Promise.all([
        createUser({ data: { email: generateUniqueEmail('user1') } }),
        createUser({ data: { email: generateUniqueEmail('user2') } }),
        createUser({ data: { email: generateUniqueEmail('user3') } }),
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

      // Assign 2 members to department1, 1 member to department2
      await appendMemberToDepartment({
        memberId: members[0].id,
        departmentId: department1.id,
      });
      await appendMemberToDepartment({
        memberId: members[1].id,
        departmentId: department1.id,
      });
      await appendMemberToDepartment({
        memberId: members[2].id,
        departmentId: department2.id,
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      const hrDept = result.departments.find((d) => d.name.includes('HR'));
      const financeDept = result.departments.find((d) =>
        d.name.includes('Finance'),
      );

      expect(hrDept?.memberCount).toBe(2);
      expect(financeDept?.memberCount).toBe(1);
    });

    it('should verify ordering by name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Zebra'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Alpha'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Beta'),
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(3);
      expect(result.departments[0].name).toContain('Alpha');
      expect(result.departments[1].name).toContain('Beta');
      expect(result.departments[2].name).toContain('Zebra');
    });

    it('should handle search with partial matches', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Human Resources'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('HR Management'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Finance'),
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        search: 'HR',
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(1);
      expect(result.departments.every((d) => d.name.includes('HR'))).toBe(true);
    });

    it('should handle case-insensitive search', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('HR Department'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Finance Team'),
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        search: 'hr',
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(1);
      expect(result.departments[0].name).toContain('HR');
    });
  });

  describe('Failure Cases', () => {
    it('should return empty list for invalid organization', async () => {
      const params = {
        organizationId: randomUUID(),
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(0);
      expect(result.total).toBe(0);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.totalPages).toBe(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty organization (no departments)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(0);
      expect(result.total).toBe(0);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.totalPages).toBe(0);
    });

    it('should handle large datasets with pagination', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      // Create 100 departments
      await Promise.all(
        Array.from({ length: 100 }, (_, i) =>
          createOrganizationDepartment({
            organization,
            data: {
              name: generateUniqueDepartmentName(
                `Dept${i.toString().padStart(3, '0')}`,
              ),
            },
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        page: 3,
        limit: 20,
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(20);
      expect(result.total).toBe(100);
      expect(result.page).toBe(3);
      expect(result.limit).toBe(20);
      expect(result.totalPages).toBe(5);
    });

    it('should handle departments with 0 members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Empty Department'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Another Empty Department'),
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(result.departments.every((d) => d.memberCount === 0)).toBe(true);
    });

    it('should handle search with special characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('HR & Finance'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('IT Support'),
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        search: '&',
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(1);
      expect(result.departments[0].name).toContain('&');
    });

    it('should handle search with unicode characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Departamento de RH'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Finance Department'),
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        search: 'Departamento',
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(1);
      expect(result.departments[0].name).toContain('Departamento');
    });

    it('should handle departments with special characters in names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: 'Departamento & Financeiro (Ltda.) - Especial: @#$%^&*()',
            description: 'Department with special characters',
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Normal Department'),
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(result.departments.map((d) => d.name)).toEqual(
        expect.arrayContaining([
          'Departamento & Financeiro (Ltda.) - Especial: @#$%^&*()',
          expect.stringContaining('Normal Department'),
        ]),
      );
    });

    it('should handle departments with unicode characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: 'Departamento com Caracteres Especiais: ção, ñ, émojis 🚀',
            description: 'Department with unicode characters',
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Normal Department'),
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(result.departments.map((d) => d.name)).toEqual(
        expect.arrayContaining([
          'Departamento com Caracteres Especiais: ção, ñ, émojis 🚀',
          expect.stringContaining('Normal Department'),
        ]),
      );
    });

    it('should handle departments with very long names and descriptions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const longName = 'A'.repeat(100);
      const longDescription = 'B'.repeat(1000);

      await createOrganizationDepartment({
        organization,
        data: {
          name: longName,
          description: longDescription,
        },
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(1);
      expect(result.departments[0].name).toBe(longName);
      expect(result.departments[0].description).toBe(longDescription);
    });

    it('should handle departments with null descriptions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Department 1'),
            description: null,
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Department 2'),
            description: 'Has description',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(result.departments[0].description).toBeNull();
      expect(result.departments[1].description).toBe('Has description');
    });

    it('should handle departments with empty descriptions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Department 1'),
            description: '',
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Department 2'),
            description: 'Has description',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(result.departments[0].description).toBeNull();
      expect(result.departments[1].description).toBe('Has description');
    });

    it('should handle departments with whitespace in names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: '   Department Name   ',
            description: 'Department with whitespace',
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Normal Department'),
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(result.departments.map((d) => d.name)).toEqual(
        expect.arrayContaining([
          '   Department Name   ',
          expect.stringContaining('Normal Department'),
        ]),
      );
    });

    it('should handle departments with mixed member counts', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const departments = await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('HR'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Finance'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('IT'),
          },
        }),
      ]);

      // Create users and assign to different departments
      const users = await Promise.all([
        createUser({ data: { email: generateUniqueEmail('user1') } }),
        createUser({ data: { email: generateUniqueEmail('user2') } }),
        createUser({ data: { email: generateUniqueEmail('user3') } }),
        createUser({ data: { email: generateUniqueEmail('user4') } }),
        createUser({ data: { email: generateUniqueEmail('user5') } }),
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

      // Assign members to departments: HR=2, Finance=1, IT=2
      await appendMemberToDepartment({
        memberId: members[0].id,
        departmentId: departments[0].id,
      });
      await appendMemberToDepartment({
        memberId: members[1].id,
        departmentId: departments[0].id,
      });
      await appendMemberToDepartment({
        memberId: members[2].id,
        departmentId: departments[1].id,
      });
      await appendMemberToDepartment({
        memberId: members[3].id,
        departmentId: departments[2].id,
      });
      await appendMemberToDepartment({
        memberId: members[4].id,
        departmentId: departments[2].id,
      });

      const params = {
        organizationId: organization.id,
      };

      const result = await listDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(3);
      const memberCounts = result.departments.map((d) => d.memberCount);
      expect(memberCounts).toEqual(expect.arrayContaining([1, 2, 2]));
    });

    it('should handle concurrent access to same organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('HR'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Finance'),
          },
        }),
      ]);

      // Try to list departments concurrently
      const promises = [
        listDepartmentsUseCase.execute({
          organizationId: organization.id,
        }),
        listDepartmentsUseCase.execute({
          organizationId: organization.id,
        }),
        listDepartmentsUseCase.execute({
          organizationId: organization.id,
        }),
      ];

      const results = await Promise.all(promises);

      // All should succeed and return same data
      expect(results).toHaveLength(3);
      results.forEach((result) => {
        expect(result.departments).toHaveLength(2);
        expect(result.total).toBe(2);
      });
    });
  });
});
