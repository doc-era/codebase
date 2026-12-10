import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { GetServiceFlowUseCase } from './get-service-flow.useCase';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { NotFoundException } from '@nestjs/common';
import { createServiceFlow } from '../../../../../../../tests/factories/service-flow.factory';
import { createServiceFlowStep } from '../../../../../../../tests/factories/service-flow-step.factory';
import { createServiceFlowStepDocument } from '../../../../../../../tests/factories/service-flow-step-document.factory';
import { createServiceFlowStepDependency } from '../../../../../../../tests/factories/service-flow-step-dependency.factory';
import { randomUUID } from 'node:crypto';

describe('GetServiceFlowUseCase', () => {
  let module: TestingModule;
  let getServiceFlowUseCase: GetServiceFlowUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GetServiceFlowUseCase, GetCurrentMemberUseCase],
    }).compile();

    getServiceFlowUseCase = module.get<GetServiceFlowUseCase>(
      GetServiceFlowUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get service flow by id', async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const serviceFlow = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Test Service Flow',
          description: 'Test Description',
          createdByMemberId: member.id,
        },
      });

      const result = await getServiceFlowUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        userId: user.id,
      });

      expect(result).toMatchObject({
        id: serviceFlow.id,
        organizationId: organization.id,
        name: 'Test Service Flow',
        description: 'Test Description',
        isActive: true,
        steps: [],
      });
      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.updatedAt).toBeInstanceOf(Date);
    });

    it('returns the folder template', async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const serviceFlow = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Flow',
          createdByMemberId: member.id,
          folderTemplate: ['Contrato social'],
        },
      });

      const result = await getServiceFlowUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        userId: user.id,
      });

      expect(result.folderTemplate).toEqual(['Contrato social']);
    });

    it('should get service flow with steps', async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const serviceFlow = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Test Service Flow',
          createdByMemberId: member.id,
        },
      });

      const step1 = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Step 1',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });

      const step2 = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Step 2',
          lexorank: 'b0',
          createdByMemberId: member.id,
        },
      });

      const result = await getServiceFlowUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        userId: user.id,
      });

      expect(result.steps).toHaveLength(2);
      expect(result.steps[0].id).toBe(step1.id);
      expect(result.steps[0].name).toBe('Step 1');
      expect(result.steps[1].id).toBe(step2.id);
      expect(result.steps[1].name).toBe('Step 2');
    });

    it('should get service flow with steps, documents and dependencies', async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const serviceFlow = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Test Service Flow',
          createdByMemberId: member.id,
        },
      });

      const step1 = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Step 1',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });

      const step2 = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Step 2',
          lexorank: 'b0',
          createdByMemberId: member.id,
        },
      });

      const document = await createServiceFlowStepDocument({
        data: {
          stepId: step1.id,
          name: 'Required Document',
          isRequired: true,
          createdByMemberId: member.id,
        },
      });

      const dependency = await createServiceFlowStepDependency({
        data: {
          stepId: step2.id,
          dependsOnStepId: step1.id,
        },
      });

      const result = await getServiceFlowUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        userId: user.id,
      });

      expect(result.steps).toHaveLength(2);

      const step1Result = result.steps.find((s) => s.id === step1.id);
      expect(step1Result).toBeDefined();
      expect(step1Result?.documents).toHaveLength(1);
      expect(step1Result?.documents[0].id).toBe(document.id);
      expect(step1Result?.documents[0].name).toBe('Required Document');
      expect(step1Result?.documents[0].isRequired).toBe(true);
      expect(step1Result?.dependencies).toHaveLength(0);

      const step2Result = result.steps.find((s) => s.id === step2.id);
      expect(step2Result).toBeDefined();
      expect(step2Result?.dependencies).toHaveLength(1);
      expect(step2Result?.dependencies[0].id).toBe(dependency.id);
      expect(step2Result?.dependencies[0].dependsOnStepId).toBe(step1.id);
      expect(step2Result?.documents).toHaveLength(0);
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException when service flow does not exist', async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      await expect(
        getServiceFlowUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: randomUUID(),
          userId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        getServiceFlowUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: randomUUID(),
          userId: user.id,
        }),
      ).rejects.toThrow('Fluxo de serviço não encontrado');
    });
  });
});
