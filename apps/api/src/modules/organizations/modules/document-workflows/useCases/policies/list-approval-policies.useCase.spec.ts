import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { ListApprovalPoliciesUseCase } from './list-approval-policies.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createApprovalPolicy } from '../../../../../../../tests/factories/approval-policy.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';

describe('ListApprovalPoliciesUseCase', () => {
  let module: TestingModule;
  let useCase: ListApprovalPoliciesUseCase;
  let sequelize: Sequelize;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    useCase = module.get<ListApprovalPoliciesUseCase>(
      ListApprovalPoliciesUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all policies with pagination', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Policy 1',
          createdByMemberId: member.id,
        },
      });
      await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Policy 2',
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        page: 1,
        limit: 10,
      });

      expect(result.policies).toHaveLength(2);
      expect(result.pagination.total).toBe(2);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.limit).toBe(10);
      expect(result.pagination.totalPages).toBe(1);
    });

    it('should filter policies by search term', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Contratos Comerciais',
          createdByMemberId: member.id,
        },
      });
      await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Documentos Financeiros',
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        search: 'Contratos',
        page: 1,
        limit: 10,
      });

      expect(result.policies).toHaveLength(1);
      expect(result.policies[0].name).toBe('Contratos Comerciais');
    });

    it('should filter policies by isActive status', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Active Policy',
          isActive: true,
          createdByMemberId: member.id,
        },
      });
      await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Inactive Policy',
          isActive: false,
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        isActive: true,
        page: 1,
        limit: 10,
      });

      expect(result.policies).toHaveLength(1);
      expect(result.policies[0].name).toBe('Active Policy');
    });

    it('should handle pagination correctly', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      // Create 15 policies
      for (let i = 1; i <= 15; i++) {
        await createApprovalPolicy({
          data: {
            organizationId: organization.id,
            name: `Policy ${i}`,
            createdByMemberId: member.id,
          },
        });
      }

      const page1 = await useCase.execute({
        organizationId: organization.id,
        page: 1,
        limit: 10,
      });

      expect(page1.policies).toHaveLength(10);
      expect(page1.pagination.total).toBe(15);
      expect(page1.pagination.totalPages).toBe(2);

      const page2 = await useCase.execute({
        organizationId: organization.id,
        page: 2,
        limit: 10,
      });

      expect(page2.policies).toHaveLength(5);
      expect(page2.pagination.total).toBe(15);
    });

    it('should return policies with steps count', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Policy with Steps',
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        page: 1,
        limit: 10,
      });

      expect(result.policies[0]).toHaveProperty('stepsCount');
      expect(result.policies[0].stepsCount).toBe(0);
    });

    it('should only return policies from specified organization', async () => {
      const org1 = await createOrganization({ data: { name: 'Org 1' } });
      const org2 = await createOrganization({ data: { name: 'Org 2' } });
      const user = await createUser();
      const member1 = await createOrganizationMember({
        data: { organizationId: org1.id, userId: user.id },
      });
      const member2 = await createOrganizationMember({
        data: { organizationId: org2.id, userId: user.id },
      });

      await createApprovalPolicy({
        data: {
          organizationId: org1.id,
          name: 'Org 1 Policy',
          createdByMemberId: member1.id,
        },
      });
      await createApprovalPolicy({
        data: {
          organizationId: org2.id,
          name: 'Org 2 Policy',
          createdByMemberId: member2.id,
        },
      });

      const result = await useCase.execute({
        organizationId: org1.id,
        page: 1,
        limit: 10,
      });

      expect(result.policies).toHaveLength(1);
      expect(result.policies[0].name).toBe('Org 1 Policy');
    });

    it('should return empty array when no policies exist', async () => {
      const organization = await createOrganization();

      const result = await useCase.execute({
        organizationId: organization.id,
        page: 1,
        limit: 10,
      });

      expect(result.policies).toEqual([]);
      expect(result.pagination.total).toBe(0);
    });
  });
});
