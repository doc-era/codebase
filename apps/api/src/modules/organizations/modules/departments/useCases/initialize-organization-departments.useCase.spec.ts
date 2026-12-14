import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { InitializeOrganizationDepartmentsUseCase } from './initialize-organization-departments.useCase';
import { Sequelize } from 'sequelize-typescript';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('InitializeOrganizationDepartmentsUseCase', () => {
  let module: TestingModule;
  let initializeOrganizationDepartmentsUseCase: InitializeOrganizationDepartmentsUseCase;
  let sequelize: Sequelize;
  let departmentModel: typeof OrganizationDepartment;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [InitializeOrganizationDepartmentsUseCase],
    }).compile();

    initializeOrganizationDepartmentsUseCase =
      module.get<InitializeOrganizationDepartmentsUseCase>(
        InitializeOrganizationDepartmentsUseCase,
      );
    sequelize = module.get<Sequelize>(Sequelize);
    departmentModel = sequelize.models
      .OrganizationDepartment as typeof OrganizationDepartment;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should initialize default departments (RH, Financeiro, Contabilidade, Diretores)', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
      };

      const result =
        await initializeOrganizationDepartmentsUseCase.execute(params);

      expect(result.departmentIds).toHaveLength(4);

      // Verify all 4 departments were created
      const departments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(departments).toHaveLength(4);

      // Verify department names
      const departmentNames = departments.map((d) => d.name);
      expect(departmentNames).toEqual(
        expect.arrayContaining([
          'RH',
          'Financeiro',
          'Contabilidade',
          'Diretores',
        ]),
      );
    });

    it('should verify all 4 departments created', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
      };

      const result =
        await initializeOrganizationDepartmentsUseCase.execute(params);

      expect(result.departmentIds).toBeDefined();
      expect(result.departmentIds).toHaveLength(4);

      // Verify departments exist in database
      const departments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(departments).toHaveLength(4);
    });

    it('should verify department IDs returned', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
      };

      const result =
        await initializeOrganizationDepartmentsUseCase.execute(params);

      expect(result.departmentIds).toHaveLength(4);
    });

    it('should create departments with correct organization association', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
      };

      await initializeOrganizationDepartmentsUseCase.execute(params);

      // Verify all departments belong to the correct organization
      const departments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(departments).toHaveLength(4);
      expect(
        departments.every((d) => d.organizationId === organization.id),
      ).toBe(true);
    });

    it('should create departments with null descriptions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const params = {
        organizationId: organization.id,
      };

      await initializeOrganizationDepartmentsUseCase.execute(params);

      // Verify all departments have null descriptions
      const departments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(departments).toHaveLength(4);
      expect(departments.every((d) => d.description === null)).toBe(true);
    });

    it('should create departments with correct timestamps', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const beforeTime = new Date();

      const params = {
        organizationId: organization.id,
      };

      await initializeOrganizationDepartmentsUseCase.execute(params);

      const afterTime = new Date();

      // Verify all departments have correct timestamps
      const departments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(departments).toHaveLength(4);

      departments.forEach((dept) => {
        expect(dept.createdAt).toBeDefined();
        expect(dept.updatedAt).toBeDefined();
        expect(dept.createdAt.getTime()).toBeGreaterThanOrEqual(
          beforeTime.getTime(),
        );
        expect(dept.createdAt.getTime()).toBeLessThanOrEqual(
          afterTime.getTime(),
        );
        expect(dept.updatedAt.getTime()).toBeGreaterThanOrEqual(
          beforeTime.getTime(),
        );
        expect(dept.updatedAt.getTime()).toBeLessThanOrEqual(
          afterTime.getTime(),
        );
      });
    });
  });

  describe('Failure Cases', () => {
    it('should handle non-existent organization', async () => {
      const params = {
        organizationId: randomUUID(),
      };

      // Should not throw error, but departments won't be created
      await expect(
        initializeOrganizationDepartmentsUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.organizations.organizationNotFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle multiple organizations', async () => {
      const organizations = await Promise.all([
        createOrganization({ data: { name: generateUniqueOrgName() } }),
        createOrganization({ data: { name: generateUniqueOrgName() } }),
        createOrganization({ data: { name: generateUniqueOrgName() } }),
      ]);

      const results = await Promise.all(
        organizations.map((org) =>
          initializeOrganizationDepartmentsUseCase.execute({
            organizationId: org.id,
          }),
        ),
      );

      expect(results).toHaveLength(3);

      // Verify all organizations have 4 departments each
      for (const org of organizations) {
        const departments = await departmentModel.findAll({
          where: { organizationId: org.id },
        });
        expect(departments).toHaveLength(4);
      }
    });

    it('should handle rapid sequential initialization', async () => {
      const organizations = await Promise.all(
        Array.from({ length: 10 }, () =>
          createOrganization({ data: { name: generateUniqueOrgName() } }),
        ),
      );

      const results = await Promise.all(
        organizations.map((org) =>
          initializeOrganizationDepartmentsUseCase.execute({
            organizationId: org.id,
          }),
        ),
      );

      expect(results).toHaveLength(10);

      // Verify all organizations have 4 departments each
      for (const org of organizations) {
        const departments = await departmentModel.findAll({
          where: { organizationId: org.id },
        });
        expect(departments).toHaveLength(4);
      }
    });

    it('should handle departments with special characters in organization name', async () => {
      const organization = await createOrganization({
        data: {
          name: 'Organização & Financeira (Ltda.) - Especial: @#$%^&*()',
        },
      });

      const params = {
        organizationId: organization.id,
      };

      const result =
        await initializeOrganizationDepartmentsUseCase.execute(params);

      expect(result.departmentIds).toHaveLength(4);

      // Verify departments were created
      const departments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(departments).toHaveLength(4);
    });
  });

  describe('Language', () => {
    it("seeds the names in the organization's default language", async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName(), defaultLanguage: 'en' },
      });

      await initializeOrganizationDepartmentsUseCase.execute({
        organizationId: organization.id,
      });

      const departments = await departmentModel.findAll({
        where: { organizationId: organization.id },
      });
      expect(departments.map((d) => d.name).sort()).toEqual([
        'Accounting',
        'Directors',
        'Finance',
        'HR',
      ]);
    });
  });
});
