import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { UpdateApprovalPolicyStepsUseCase } from './update-approval-policy-steps.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createApprovalPolicy } from '../../../../../../../tests/factories/approval-policy.factory';
import { createApprovalPolicyStep } from '../../../../../../../tests/factories/approval-policy-step.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import ApprovalPolicyStep from '../../../../../../database/models/approval-policy-step.model';
import { randomUUID } from 'node:crypto';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';

describe('UpdateApprovalPolicyStepsUseCase', () => {
  let module: TestingModule;
  let useCase: UpdateApprovalPolicyStepsUseCase;
  let sequelize: Sequelize;
  let stepModel: typeof ApprovalPolicyStep;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [UpdateApprovalPolicyStepsUseCase],
    }).compile();

    useCase = module.get<UpdateApprovalPolicyStepsUseCase>(
      UpdateApprovalPolicyStepsUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    stepModel = sequelize.models
      .ApprovalPolicyStep as typeof ApprovalPolicyStep;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update policy steps successfully', async () => {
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

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      // Create initial steps
      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Old Step',
          approverRoleIds: [role1.id],
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
        steps: [
          {
            stepName: 'New Step 1',
            approverRoleIds: [role1.id],
            isRequired: true,
            slaHours: 24,
          },
          {
            stepName: 'New Step 2',
            approverRoleIds: [role2.id],
            isRequired: false,
            slaHours: 48,
          },
        ],
      });

      expect(result.id).toBe(policy.id);
      expect(result.steps).toHaveLength(2);
      expect(result.steps[0].stepName).toBe('New Step 1');
      expect(result.steps[0].stepOrder).toBe(1);
      expect(result.steps[0].slaHours).toBe(24);
      expect(result.steps[1].stepName).toBe('New Step 2');
      expect(result.steps[1].stepOrder).toBe(2);
      expect(result.steps[1].slaHours).toBe(48);

      // Verify old steps were deleted
      const stepsInDb = await stepModel.findAll({
        where: { approvalPolicyId: policy.id },
      });
      expect(stepsInDb).toHaveLength(2);
    });

    it('should handle optional fields correctly', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role' },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
        steps: [
          {
            stepName: 'Step Without SLA',
            approverRoleIds: [role.id],
          },
        ],
      });

      expect(result.steps[0].isRequired).toBe(true); // Default to true
      expect(result.steps[0].slaHours).toBeNull();
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException if policy not found', async () => {
      const organization = await createOrganization();
      const role = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role' },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          policyId: randomUUID(),
          steps: [
            {
              stepName: 'Step',
              approverRoleIds: [role.id],
            },
          ],
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.workflows.policyNotFound',
      });
    });

    it('should throw NotFoundException if policy belongs to different organization', async () => {
      const org1 = await createOrganization();
      const org2 = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: org1.id, userId: user.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: org1.id, name: 'Role' },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: org1.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      await expect(
        useCase.execute({
          organizationId: org2.id,
          policyId: policy.id,
          steps: [
            {
              stepName: 'Step',
              approverRoleIds: [role.id],
            },
          ],
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.workflows.policyNotFound',
      });
    });

    it('should throw BadRequestException if role does not exist', async () => {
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

      const fakeRoleId = randomUUID();

      await expect(
        useCase.execute({
          organizationId: organization.id,
          policyId: policy.id,
          steps: [
            {
              stepName: 'Step',
              approverRoleIds: [fakeRoleId],
            },
          ],
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.workflows.rolesNotFound',
      });
    });

    it('should throw BadRequestException if role belongs to different organization', async () => {
      const org1 = await createOrganization();
      const org2 = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: org1.id, userId: user.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: org2.id, name: 'Role' },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: org1.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      await expect(
        useCase.execute({
          organizationId: org1.id,
          policyId: policy.id,
          steps: [
            {
              stepName: 'Step',
              approverRoleIds: [role.id],
            },
          ],
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.workflows.rolesNotFound',
      });
    });
  });
});
