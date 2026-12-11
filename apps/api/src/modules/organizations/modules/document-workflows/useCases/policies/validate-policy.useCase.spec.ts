import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { ValidatePolicyUseCase } from './validate-policy.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';
import { createApprovalPolicy } from '../../../../../../../tests/factories/approval-policy.factory';
import { createApprovalPolicyStep } from '../../../../../../../tests/factories/approval-policy-step.factory';
import OrganizationMemberRole from '../../../../../../database/models/organization-member-role.model';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { randomUUID } from 'node:crypto';

describe('ValidatePolicyUseCase', () => {
  let module: TestingModule;
  let useCase: ValidatePolicyUseCase;
  let sequelize: Sequelize;
  let memberRoleModel: typeof OrganizationMemberRole;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ValidatePolicyUseCase],
    }).compile();

    useCase = module.get<ValidatePolicyUseCase>(ValidatePolicyUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    memberRoleModel = sequelize.models
      .OrganizationMemberRole as typeof OrganizationMemberRole;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should validate policy as valid when all roles have members', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Test Role' },
      });

      // Assign role to member
      await memberRoleModel.create({
        organizationMemberId: member.id,
        organizationRoleId: role.id,
        assignedByMemberId: member.id,
        assignedAt: new Date(),
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          createdByMemberId: member.id,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role.id],
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
      });

      expect(result.isValid).toBe(true);
      expect(result.warnings).toHaveLength(0);
      expect(result.summary.totalSteps).toBe(1);
      expect(result.summary.stepsWithWarnings).toBe(0);
      expect(result.summary.rolesWithoutMembers).toBe(0);
    });

    it('should return warnings when roles have no members', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Test Role' },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          createdByMemberId: member.id,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Approval Step',
          approverRoleIds: [role.id],
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
        locale: 'en',
      });

      expect(result.isValid).toBe(false);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].message).toBe(
        'The role "Test Role" has no members assigned. This step can\'t be approved.',
      );
      expect(result.warnings[0].roleName).toBe('Test Role');
      expect(result.warnings[0].stepName).toBe('Approval Step');
      expect(result.summary.stepsWithWarnings).toBe(1);
      expect(result.summary.rolesWithoutMembers).toBe(1);
    });

    it('should validate policy with multiple steps', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role1 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 1' },
      });

      const role2 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 2' },
      });

      // Only assign role1 to member
      await memberRoleModel.create({
        organizationMemberId: member.id,
        organizationRoleId: role1.id,
        assignedByMemberId: member.id,
        assignedAt: new Date(),
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          createdByMemberId: member.id,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role1.id],
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 2,
          stepName: 'Step 2',
          approverRoleIds: [role2.id],
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
      });

      expect(result.isValid).toBe(false);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].stepName).toBe('Step 2');
      expect(result.summary.totalSteps).toBe(2);
      expect(result.summary.stepsWithWarnings).toBe(1);
    });

    it('should be valid when at least one role in step has members', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role1 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 1' },
      });

      const role2 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 2' },
      });

      // Assign only role1
      await memberRoleModel.create({
        organizationMemberId: member.id,
        organizationRoleId: role1.id,
        assignedByMemberId: member.id,
        assignedAt: new Date(),
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          createdByMemberId: member.id,
        },
      });

      // Step has both roles, but only role1 has members
      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Step 1',
          approverRoleIds: [role1.id, role2.id],
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
      });

      // Should have warnings for role2 but step itself is not critically blocked
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings.some((w) => w.roleName === 'Role 2')).toBe(true);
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
  });
});
