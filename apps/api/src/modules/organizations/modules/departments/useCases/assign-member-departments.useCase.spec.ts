import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { AssignMemberDepartmentsUseCase } from './assign-member-departments.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationMemberDepartment from '../../../../../database/models/organization-member-department.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createOrganizationDepartment } from '../../../../../../tests/factories/organizationDepartment.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { appendMemberToDepartment } from '../../../../../../tests/factories/organizationMemberDepartment.factory';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { generateUniqueDepartmentName } from '../../../../../../tests/helpers/organization';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

describe('AssignMemberDepartmentsUseCase', () => {
  let module: TestingModule;
  let assignMemberDepartmentsUseCase: AssignMemberDepartmentsUseCase;
  let sequelize: Sequelize;

  let memberDepartmentModel: typeof OrganizationMemberDepartment;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    assignMemberDepartmentsUseCase = module.get<AssignMemberDepartmentsUseCase>(
      AssignMemberDepartmentsUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);

    memberDepartmentModel = sequelize.models
      .OrganizationMemberDepartment as typeof OrganizationMemberDepartment;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should assign member to single department', async () => {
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

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        departmentIds: [department.id],
      };

      const result = await assignMemberDepartmentsUseCase.execute(params);

      expect(result).toMatchObject({
        memberId: member.id,
        departmentIds: [department.id],
      });

      // Verify association was created
      const association = await memberDepartmentModel.findOne({
        where: {
          organizationMemberId: member.id,
          departmentId: department.id,
        },
      });
      expect(association).toBeDefined();
    });

    it('should assign member to multiple departments', async () => {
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
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('IT'),
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        departmentIds: departments.map((d) => d.id),
      };

      const result = await assignMemberDepartmentsUseCase.execute(params);

      expect(result).toMatchObject({
        memberId: member.id,
        departmentIds: departments.map((d) => d.id),
      });

      // Verify all associations were created
      const associations = await memberDepartmentModel.findAll({
        where: {
          organizationMemberId: member.id,
        },
      });
      expect(associations).toHaveLength(3);
    });

    it('should replace existing department assignments', async () => {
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

      const oldDepartments = await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Old HR'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Old Finance'),
          },
        }),
      ]);

      const newDepartments = await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('New HR'),
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('New Finance'),
          },
        }),
      ]);

      // Assign to old departments first
      await Promise.all(
        oldDepartments.map((dept) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: dept.id,
          }),
        ),
      );

      // Replace with new departments
      const params = {
        organizationId: organization.id,
        memberId: member.id,
        departmentIds: newDepartments.map((d) => d.id),
      };

      const result = await assignMemberDepartmentsUseCase.execute(params);

      expect(result).toMatchObject({
        memberId: member.id,
        departmentIds: newDepartments.map((d) => d.id),
      });

      // Verify old associations were removed and new ones created
      const associations = await memberDepartmentModel.findAll({
        where: {
          organizationMemberId: member.id,
        },
      });
      expect(associations).toHaveLength(2);
      expect(associations.map((a) => a.departmentId)).toEqual(
        expect.arrayContaining(newDepartments.map((d) => d.id)),
      );
    });

    it('should remove all departments (empty array)', async () => {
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

      // Assign to departments first
      await Promise.all(
        departments.map((dept) =>
          appendMemberToDepartment({
            memberId: member.id,
            departmentId: dept.id,
          }),
        ),
      );

      // Remove all departments
      const params = {
        organizationId: organization.id,
        memberId: member.id,
        departmentIds: [],
      };

      const result = await assignMemberDepartmentsUseCase.execute(params);

      expect(result).toMatchObject({
        memberId: member.id,
        departmentIds: [],
      });

      // Verify all associations were removed
      const associations = await memberDepartmentModel.findAll({
        where: {
          organizationMemberId: member.id,
        },
      });
      expect(associations).toHaveLength(0);
    });

    it('should assign to same departments (idempotent)', async () => {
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

      // Assign to department
      const params = {
        organizationId: organization.id,
        memberId: member.id,
        departmentIds: [department.id],
      };

      const result1 = await assignMemberDepartmentsUseCase.execute(params);

      // Assign to same department again
      const result2 = await assignMemberDepartmentsUseCase.execute(params);

      expect(result1).toMatchObject({
        memberId: member.id,
        departmentIds: [department.id],
      });
      expect(result2).toMatchObject({
        memberId: member.id,
        departmentIds: [department.id],
      });

      // Verify only one association exists
      const associations = await memberDepartmentModel.findAll({
        where: {
          organizationMemberId: member.id,
        },
      });
      expect(associations).toHaveLength(1);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when member not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      const params = {
        organizationId: organization.id,
        memberId: randomUUID(),
        departmentIds: [department.id],
      };

      await expect(
        assignMemberDepartmentsUseCase.execute(params),
      ).rejects.toThrow(
        new NotFoundException('Membro não encontrado nesta organização'),
      );
    });

    it('should throw error when member not in organization', async () => {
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
        organization: organization2,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      const params = {
        organizationId: organization2.id,
        memberId: member.id,
        departmentIds: [department.id],
      };

      await expect(
        assignMemberDepartmentsUseCase.execute(params),
      ).rejects.toThrow(
        new NotFoundException('Membro não encontrado nesta organização'),
      );
    });

    it('should throw error when department not found', async () => {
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

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        departmentIds: [randomUUID()],
      };

      await expect(
        assignMemberDepartmentsUseCase.execute(params),
      ).rejects.toThrow(
        new BadRequestException(
          'Um ou mais departamentos não foram encontrados nesta organização',
        ),
      );
    });

    it('should throw error when department not in organization', async () => {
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
        organization: organization2,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      const params = {
        organizationId: organization1.id,
        memberId: member.id,
        departmentIds: [department.id],
      };

      await expect(
        assignMemberDepartmentsUseCase.execute(params),
      ).rejects.toThrow(
        new BadRequestException(
          'Um ou mais departamentos não foram encontrados nesta organização',
        ),
      );
    });

    it('should throw error when mixed valid/invalid department IDs', async () => {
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

      const validDepartment = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        departmentIds: [validDepartment.id, randomUUID()],
      };

      await expect(
        assignMemberDepartmentsUseCase.execute(params),
      ).rejects.toThrow(
        new BadRequestException(
          'Um ou mais departamentos não foram encontrados nesta organização',
        ),
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent assignment operations', async () => {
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

      // Try to assign to departments concurrently
      const promises = [
        assignMemberDepartmentsUseCase.execute({
          organizationId: organization.id,
          memberId: member.id,
          departmentIds: [departments[0].id],
        }),
        assignMemberDepartmentsUseCase.execute({
          organizationId: organization.id,
          memberId: member.id,
          departmentIds: [departments[1].id],
        }),
      ];

      const results = await Promise.allSettled(promises);

      // Both should succeed (last one wins)
      const successful = results.filter((r) => r.status === 'fulfilled');
      expect(successful).toHaveLength(2);

      // Verify member has department assignments
      const associations = await memberDepartmentModel.findAll({
        where: {
          organizationMemberId: member.id,
        },
      });
      expect(associations).toHaveLength(1);
    });

    it('should handle transaction rollback on error', async () => {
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

      const validDepartment = await createOrganizationDepartment({
        organization,
        data: {
          name: generateUniqueDepartmentName(),
        },
      });

      // Try to assign to valid and invalid departments
      await expect(
        assignMemberDepartmentsUseCase.execute({
          organizationId: organization.id,
          memberId: member.id,
          departmentIds: [validDepartment.id, randomUUID()],
        }),
      ).rejects.toThrow();

      // Verify no associations were created
      const associations = await memberDepartmentModel.findAll({
        where: {
          organizationMemberId: member.id,
        },
      });
      expect(associations).toHaveLength(0);
    });

    it('should handle duplicate department IDs in input (should filter)', async () => {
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

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        departmentIds: [department.id, department.id, department.id],
      };

      const result = await assignMemberDepartmentsUseCase.execute(params);

      expect(result).toMatchObject({
        memberId: member.id,
        departmentIds: [department.id],
      });

      // Verify only one association was created
      const associations = await memberDepartmentModel.findAll({
        where: {
          organizationMemberId: member.id,
        },
      });
      expect(associations).toHaveLength(1);
    });

    it('should assign member to many departments', async () => {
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
        Array.from({ length: 20 }, (_, i) =>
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
        memberId: member.id,
        departmentIds: departments.map((d) => d.id),
      };

      const result = await assignMemberDepartmentsUseCase.execute(params);

      expect(result).toMatchObject({
        memberId: member.id,
        departmentIds: departments.map((d) => d.id),
      });

      // Verify all associations were created
      const associations = await memberDepartmentModel.findAll({
        where: {
          organizationMemberId: member.id,
        },
      });
      expect(associations).toHaveLength(20);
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
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: 'Departamento com Caracteres Especiais: ção, ñ, émojis 🚀',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        departmentIds: departments.map((d) => d.id),
      };

      const result = await assignMemberDepartmentsUseCase.execute(params);

      expect(result).toMatchObject({
        memberId: member.id,
        departmentIds: departments.map((d) => d.id),
      });

      // Verify associations were created
      const associations = await memberDepartmentModel.findAll({
        where: {
          organizationMemberId: member.id,
        },
      });
      expect(associations).toHaveLength(2);
    });

    it('should handle departments with very long names', async () => {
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
      const department = await createOrganizationDepartment({
        organization,
        data: {
          name: longName,
        },
      });

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        departmentIds: [department.id],
      };

      const result = await assignMemberDepartmentsUseCase.execute(params);

      expect(result).toMatchObject({
        memberId: member.id,
        departmentIds: [department.id],
      });

      // Verify association was created
      const associations = await memberDepartmentModel.findAll({
        where: {
          organizationMemberId: member.id,
        },
      });
      expect(associations).toHaveLength(1);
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
      ]);

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        departmentIds: departments.map((d) => d.id),
      };

      const result = await assignMemberDepartmentsUseCase.execute(params);

      expect(result).toMatchObject({
        memberId: member.id,
        departmentIds: departments.map((d) => d.id),
      });

      // Verify associations were created
      const associations = await memberDepartmentModel.findAll({
        where: {
          organizationMemberId: member.id,
        },
      });
      expect(associations).toHaveLength(2);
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

      const departments = await Promise.all([
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('HR'),
            description: '',
          },
        }),
        createOrganizationDepartment({
          organization,
          data: {
            name: generateUniqueDepartmentName('Finance'),
            description: 'Has description',
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        departmentIds: departments.map((d) => d.id),
      };

      const result = await assignMemberDepartmentsUseCase.execute(params);

      expect(result).toMatchObject({
        memberId: member.id,
        departmentIds: departments.map((d) => d.id),
      });

      // Verify associations were created
      const associations = await memberDepartmentModel.findAll({
        where: {
          organizationMemberId: member.id,
        },
      });
      expect(associations).toHaveLength(2);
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

      const params = {
        organizationId: organization.id,
        memberId: member.id,
        departmentIds: departments.map((d) => d.id),
      };

      const result = await assignMemberDepartmentsUseCase.execute(params);

      expect(result).toMatchObject({
        memberId: member.id,
        departmentIds: departments.map((d) => d.id),
      });

      // Verify associations were created
      const associations = await memberDepartmentModel.findAll({
        where: {
          organizationMemberId: member.id,
        },
      });
      expect(associations).toHaveLength(2);
    });
  });
});
