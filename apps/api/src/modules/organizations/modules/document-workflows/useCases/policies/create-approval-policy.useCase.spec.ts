import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { CreateApprovalPolicyUseCase } from './create-approval-policy.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createOrganizationRole } from '../../../../../../../tests/factories/organization-role.factory';
import ApprovalPolicy from '../../../../../../database/models/approval-policy.model';
import ApprovalPolicyStep from '../../../../../../database/models/approval-policy-step.model';
import { ApprovalPolicyTriggerType } from '../../../../../../database/models/approval-policy.model';
import { randomUUID } from 'node:crypto';

describe('CreateApprovalPolicyUseCase', () => {
  let module: TestingModule;
  let useCase: CreateApprovalPolicyUseCase;
  let sequelize: Sequelize;
  let policyModel: typeof ApprovalPolicy;
  let stepModel: typeof ApprovalPolicyStep;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [CreateApprovalPolicyUseCase],
    }).compile();

    useCase = module.get<CreateApprovalPolicyUseCase>(
      CreateApprovalPolicyUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    policyModel = sequelize.models.ApprovalPolicy as typeof ApprovalPolicy;
    stepModel = sequelize.models
      .ApprovalPolicyStep as typeof ApprovalPolicyStep;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create an approval policy with steps', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const role1 = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Analista Jurídico',
        },
      });

      const role2 = await createOrganizationRole({
        data: {
          organizationId: organization.id,
          name: 'Diretor Financeiro',
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        userId: user.id,
        name: 'Aprovação de Contratos',
        description: 'Política para aprovar contratos',
        steps: [
          {
            stepName: 'Revisão Jurídica',
            approverRoleIds: [role1.id],
            isRequired: true,
            slaHours: 48,
          },
          {
            stepName: 'Aprovação Financeira',
            approverRoleIds: [role2.id],
            isRequired: true,
            slaHours: 24,
          },
        ],
      });

      expect(result.id).toBeDefined();
      expect(result.name).toBe('Aprovação de Contratos');
      expect(result.description).toBe('Política para aprovar contratos');
      expect(result.steps).toHaveLength(2);
      expect(result.steps[0].stepName).toBe('Revisão Jurídica');
      expect(result.steps[0].stepOrder).toBe(1);
      expect(result.steps[1].stepName).toBe('Aprovação Financeira');
      expect(result.steps[1].stepOrder).toBe(2);

      const policy = await policyModel.findByPk(result.id);
      expect(policy).toBeDefined();

      const steps = await stepModel.findAll({
        where: { approvalPolicyId: result.id },
      });
      expect(steps).toHaveLength(2);
    });

    it('should create policy with multiple roles per step', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const role1 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 1' },
      });

      const role2 = await createOrganizationRole({
        data: { organizationId: organization.id, name: 'Role 2' },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        userId: user.id,
        name: 'Test Policy',
        steps: [
          {
            stepName: 'Step 1',
            approverRoleIds: [role1.id, role2.id],
          },
        ],
      });

      expect(result.steps[0].approverRoleIds).toHaveLength(2);
      expect(result.steps[0].approverRoleIds).toContain(role1.id);
      expect(result.steps[0].approverRoleIds).toContain(role2.id);
    });

    it('should set default trigger type to manual', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const role = await createOrganizationRole({
        data: { organizationId: organization.id },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        userId: user.id,
        name: 'Test Policy',
        steps: [
          {
            stepName: 'Step 1',
            approverRoleIds: [role.id],
          },
        ],
      });

      expect(result.triggerType).toBe(ApprovalPolicyTriggerType.MANUAL);
    });
  });

  describe('Failure Cases', () => {
    it('should throw BadRequestException when name is empty', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          userId: user.id,
          name: '',
          steps: [],
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.workflows.policyNameRequired',
      });
    });

    it('should throw BadRequestException when steps array is empty', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          userId: user.id,
          name: 'Test Policy',
          steps: [],
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.workflows.policyNeedsStep',
      });
    });

    it('should throw BadRequestException when step has no approver roles', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          userId: user.id,
          name: 'Test Policy',
          steps: [
            {
              stepName: 'Step 1',
              approverRoleIds: [],
            },
          ],
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.workflows.stepNeedsApprover',
      });
    });

    it('should throw NotFoundException when user is not a member', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      const role = await createOrganizationRole({
        data: { organizationId: organization.id },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          userId: user.id,
          name: 'Test Policy',
          steps: [
            {
              stepName: 'Step 1',
              approverRoleIds: [role.id],
            },
          ],
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.workflows.roleMemberNotFound',
      });
    });

    it('should throw BadRequestException when role does not exist', async () => {
      const organization = await createOrganization();
      const user = await createUser();
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      await expect(
        useCase.execute({
          organizationId: organization.id,
          userId: user.id,
          name: 'Test Policy',
          steps: [
            {
              stepName: 'Step 1',
              approverRoleIds: [randomUUID()],
            },
          ],
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.workflows.approverRolesNotFound',
      });
    });
  });
});
