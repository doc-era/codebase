import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { DeleteApprovalPolicyUseCase } from './delete-approval-policy.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createApprovalPolicy } from '../../../../../../../tests/factories/approval-policy.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import ApprovalPolicy from '../../../../../../database/models/approval-policy.model';
import { randomUUID } from 'node:crypto';

describe('DeleteApprovalPolicyUseCase', () => {
  let module: TestingModule;
  let useCase: DeleteApprovalPolicyUseCase;
  let sequelize: Sequelize;
  let policyModel: typeof ApprovalPolicy;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [DeleteApprovalPolicyUseCase],
    }).compile();

    useCase = module.get<DeleteApprovalPolicyUseCase>(
      DeleteApprovalPolicyUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    policyModel = sequelize.models.ApprovalPolicy as typeof ApprovalPolicy;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should soft delete a policy', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe('Política de aprovação excluída com sucesso');

      const updatedPolicy = await policyModel.findByPk(policy.id);
      expect(updatedPolicy?.isActive).toBe(false);
    });

    it('should delete policy that is already inactive', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          isActive: false,
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
        locale: 'en',
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe('Approval workflow deleted successfully.');
    });
  });

  describe('Failure Cases', () => {
    it('should throw NotFoundException when policy does not exist', async () => {
      const organization = await createOrganization();

      await expect(
        useCase.execute({
          organizationId: organization.id,
          policyId: randomUUID(),
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.workflows.policyNotFound',
      });
    });

    it('should throw NotFoundException when policy belongs to different organization', async () => {
      const org1 = await createOrganization({ data: { name: 'Org 1' } });
      const org2 = await createOrganization({ data: { name: 'Org 2' } });
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: org1.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: org1.id,
          name: 'Org 1 Policy',
          createdByMemberId: member.id,
        },
      });

      await expect(
        useCase.execute({
          organizationId: org2.id,
          policyId: policy.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.workflows.policyNotFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should work with transaction', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const result = await useCase.execute(
          {
            organizationId: organization.id,
            policyId: policy.id,
          },
          transaction,
        );

        expect(result.success).toBe(true);

        const updatedPolicy = await policyModel.findByPk(policy.id, {
          transaction,
        });
        expect(updatedPolicy?.isActive).toBe(false);

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });
});
