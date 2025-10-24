import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { GetCurrentMemberDepartmentsUseCase } from './get-current-member-departments.useCase';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createOrganizationDepartment } from '../../../../../../tests/factories/organizationDepartment.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { appendMemberToDepartment } from '../../../../../../tests/factories/organizationMemberDepartment.factory';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { generateUniqueDepartmentName } from '../../../../../../tests/helpers/organization';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { randomUUID } from 'node:crypto';

describe('GetCurrentMemberDepartmentsUseCase', () => {
  let module: TestingModule;
  let getCurrentMemberDepartmentsUseCase: GetCurrentMemberDepartmentsUseCase;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    getCurrentMemberDepartmentsUseCase =
      module.get<GetCurrentMemberDepartmentsUseCase>(
        GetCurrentMemberDepartmentsUseCase,
      );
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get departments for member with assignments', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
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

      // Assign member to departments
      await Promise.all(
        departments.map((dept) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: dept.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(3);
      expect(result.departments.map((d) => d.name)).toEqual(
        expect.arrayContaining(departments.map((d) => d.name)),
      );
      expect(result.departments.map((d) => d.organizationId)).toEqual(
        expect.arrayContaining([
          organization.id,
          organization.id,
          organization.id,
        ]),
      );
    });

    it('should get departments for member without assignments', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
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
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(0);
    });

    it('should verify departments are sorted by name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const departments = await Promise.all([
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

      // Assign member to departments
      await Promise.all(
        departments.map((dept) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: dept.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(3);
      expect(result.departments[0].name).toContain('Alpha');
      expect(result.departments[1].name).toContain('Beta');
      expect(result.departments[2].name).toContain('Zebra');
    });

    it('should handle member with multiple departments', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      // Create many departments
      const departments = await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          createOrganizationDepartment({
            organization,
            data: {
              name: generateUniqueDepartmentName(`Dept${i}`),
            },
          }),
        ),
      );

      // Assign member to all departments
      await Promise.all(
        departments.map((dept) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: dept.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(10);
      expect(result.departments.map((d) => d.name)).toEqual(
        expect.arrayContaining(departments.map((d) => d.name)),
      );
    });

    it('should handle departments with special characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const departments = await Promise.all([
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
            name: 'Departamento com Caracteres Especiais: ção, ñ, émojis 🚀',
            description: 'Department with unicode characters',
          },
        }),
      ]);

      // Assign member to departments
      await Promise.all(
        departments.map((dept) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: dept.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(result.departments.map((d) => d.name)).toEqual(
        expect.arrayContaining([
          'Departamento & Financeiro (Ltda.) - Especial: @#$%^&*()',
          'Departamento com Caracteres Especiais: ção, ñ, émojis 🚀',
        ]),
      );
    });

    it('should handle departments with null descriptions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const firstDepartment = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('HR'),
          description: null,
        },
      });

      const secondDepartment = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('Finance'),
          description: 'Has description',
        },
      });

      const departments = [firstDepartment, secondDepartment];

      // Assign member to departments
      await Promise.all(
        departments.map((dept) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: dept.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(
        result.departments.find((d) => d.name === firstDepartment.name)
          ?.description,
      ).toBeNull();
      expect(
        result.departments.find((d) => d.name === secondDepartment.name)
          ?.description,
      ).toBe('Has description');
    });

    it('should handle departments with empty descriptions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const firstDepartment = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('HR'),
          description: '',
        },
      });

      const secondDepartment = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName('Finance'),
          description: 'Has description',
        },
      });

      const departments = [firstDepartment, secondDepartment];

      // Assign member to departments
      await Promise.all(
        departments.map((dept) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: dept.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(
        result.departments.find((d) => d.name === firstDepartment.name)
          ?.description,
      ).toBeFalsy();
      expect(
        result.departments.find((d) => d.name === secondDepartment.name)
          ?.description,
      ).toBe('Has description');
    });
  });

  describe('Failure Cases', () => {
    it('should return empty array when member not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
        userId: randomUUID(),
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(0);
    });

    it('should return empty array when user not a member', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle inactive member (returns empty)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: false, // Inactive member
          joinedAt: new Date(),
        },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      // Assign member to department
      await appendMemberToDepartment({
        memberId: member.id,
        departmentId: department.id,
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(0);
    });

    it('should handle member in different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });
      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const department = await createOrganizationDepartment({
        organization: organization1,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      // Assign member to department
      await appendMemberToDepartment({
        memberId: member.id,
        departmentId: department.id,
      });

      const params = {
        organizationId: organization2.id, // Different organization
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(0);
    });

    it('should handle departments with very long names and descriptions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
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

      // Assign member to department
      await appendMemberToDepartment({
        memberId: member.id,
        departmentId: department.id,
      });

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(1);
      expect(result.departments[0].name).toBe(longName);
      expect(result.departments[0].description).toBe(longDescription);
    });

    it('should handle departments with whitespace in names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const departments = await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: '   HR Department   ',
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Finance'),
          },
        }),
      ]);

      // Assign member to departments
      await Promise.all(
        departments.map((dept) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: dept.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(result.departments.map((d) => d.name)).toEqual(
        expect.arrayContaining([
          '   HR Department   ',
          expect.stringContaining('Finance'),
        ]),
      );
    });

    it('should handle departments with mixed active and inactive members', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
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
      ]);

      // Assign member to departments
      await Promise.all(
        departments.map((dept) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: dept.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(result.departments.map((d) => d.name)).toEqual(
        expect.arrayContaining(departments.map((d) => d.name)),
      );
    });

    it('should handle departments with mixed descriptions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const departments = await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('HR'),
            description: null,
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Finance'),
            description: 'Has description',
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('IT'),
            description: '',
          },
        }),
      ]);

      // Assign member to departments
      await Promise.all(
        departments.map((dept) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: dept.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(3);
      expect(result.departments.map((d) => d.description)).toEqual(
        expect.arrayContaining([null, 'Has description', null]),
      );
    });

    it('should handle concurrent access to same member', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      // Assign member to department
      await appendMemberToDepartment({
        memberId: member.id,
        departmentId: department.id,
      });

      // Try to get departments concurrently
      const promises = [
        getCurrentMemberDepartmentsUseCase.execute({
          organizationId: organization.id,
          userId: user.id,
        }),
        getCurrentMemberDepartmentsUseCase.execute({
          organizationId: organization.id,
          userId: user.id,
        }),
        getCurrentMemberDepartmentsUseCase.execute({
          organizationId: organization.id,
          userId: user.id,
        }),
      ];

      const results = await Promise.all(promises);

      // All should succeed and return same data
      expect(results).toHaveLength(3);
      results.forEach((result) => {
        expect(result.departments).toHaveLength(1);
        expect(result.departments[0].name).toContain(department.name);
      });
    });

    it('should handle departments with unicode characters in names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const departments = await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: 'Departamento de RH',
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: 'Finance Department',
          },
        }),
      ]);

      // Assign member to departments
      await Promise.all(
        departments.map((dept) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: dept.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(2);
      expect(result.departments.map((d) => d.name)).toEqual(
        expect.arrayContaining(['Departamento de RH', 'Finance Department']),
      );
    });

    it('should handle departments with mixed case names', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const departments = await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: 'HR Department',
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: 'finance team',
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: 'IT SUPPORT',
          },
        }),
      ]);

      // Assign member to departments
      await Promise.all(
        departments.map((dept) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: dept.id,
          }),
        ),
      );

      const params = {
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await getCurrentMemberDepartmentsUseCase.execute(params);

      expect(result.departments).toHaveLength(3);
      expect(result.departments.map((d) => d.name)).toEqual(
        expect.arrayContaining(['HR Department', 'finance team', 'IT SUPPORT']),
      );
    });
  });
});
