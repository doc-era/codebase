import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetApprovalPolicyUseCase } from './get-approval-policy.useCase';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createApprovalPolicy } from '../../../../../../../tests/factories/approval-policy.factory';
import { createApprovalPolicyStep } from '../../../../../../../tests/factories/approval-policy-step.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { randomUUID } from 'node:crypto';

describe('GetApprovalPolicyUseCase', () => {
  let module: TestingModule;
  let useCase: GetApprovalPolicyUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GetApprovalPolicyUseCase],
    }).compile();

    useCase = module.get<GetApprovalPolicyUseCase>(GetApprovalPolicyUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get policy by id with steps', async () => {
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
          name: 'Test Policy',
          description: 'Test Description',
          createdByMemberId: member.id,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'First Step',
          approverRoleIds: [role.id],
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
      });

      expect(result.id).toBe(policy.id);
      expect(result.name).toBe('Test Policy');
      expect(result.description).toBe('Test Description');
      expect(result.steps).toHaveLength(1);
      expect(result.steps[0].stepName).toBe('First Step');
    });

    it('should return steps in correct order', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const role = await createOrganizationRole({
        data: { organizationId: organization.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 3,
          stepName: 'Third Step',
          approverRoleIds: [role.id],
        },
      });
      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'First Step',
          approverRoleIds: [role.id],
        },
      });
      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 2,
          stepName: 'Second Step',
          approverRoleIds: [role.id],
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
      });

      expect(result.steps).toHaveLength(3);
      expect(result.steps[0].stepName).toBe('First Step');
      expect(result.steps[1].stepName).toBe('Second Step');
      expect(result.steps[2].stepName).toBe('Third Step');
    });

    it('should include step details', async () => {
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
          name: 'Test Policy',
          createdByMemberId: member.id,
        },
      });

      await createApprovalPolicyStep({
        data: {
          approvalPolicyId: policy.id,
          stepOrder: 1,
          stepName: 'Test Step',
          approverRoleIds: [role.id],
          isRequired: true,
          slaHours: 48,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
      });

      expect(result.steps[0]).toMatchObject({
        stepOrder: 1,
        stepName: 'Test Step',
        approverRoleIds: [role.id],
        isRequired: true,
        slaHours: 48,
      });
    });

    it('should return policy with no steps', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          name: 'Policy without Steps',
          createdByMemberId: member.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        policyId: policy.id,
      });

      expect(result.id).toBe(policy.id);
      expect(result.steps).toEqual([]);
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
});
