import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { GetServiceFlowStepDependenciesUseCase } from './get-service-flow-step-dependencies.useCase';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { NotFoundException } from '@nestjs/common';
import { MockEventsModule } from '../../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../../events/events.module';
import { createServiceFlow } from '../../../../../../../tests/factories/service-flow.factory';
import { createServiceFlowStep } from '../../../../../../../tests/factories/service-flow-step.factory';
import { createServiceFlowStepDependency } from '../../../../../../../tests/factories/service-flow-step-dependency.factory';
import { randomUUID } from 'node:crypto';

describe('GetServiceFlowStepDependenciesUseCase', () => {
  let module: TestingModule;
  let getServiceFlowStepDependenciesUseCase: GetServiceFlowStepDependenciesUseCase;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    getServiceFlowStepDependenciesUseCase = module.get<
      GetServiceFlowStepDependenciesUseCase
    >(GetServiceFlowStepDependenciesUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get all dependencies for a step', async () => {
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

      const step3 = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Step 3',
          lexorank: 'c0',
          createdByMemberId: member.id,
        },
      });

      const dep1 = await createServiceFlowStepDependency({
        data: {
          stepId: step3.id,
          dependsOnStepId: step1.id,
        },
      });

      const dep2 = await createServiceFlowStepDependency({
        data: {
          stepId: step3.id,
          dependsOnStepId: step2.id,
        },
      });

      const result = await getServiceFlowStepDependenciesUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step3.id,
        userId: user.id,
      });

      expect(result.data.length).toBeGreaterThanOrEqual(2);
      expect(result.data.map((d) => d.id)).toContain(dep1.id);
      expect(result.data.map((d) => d.id)).toContain(dep2.id);
    });

    it('should return empty array when step has no dependencies', async () => {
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

      const step = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Test Step',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });

      const result = await getServiceFlowStepDependenciesUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step.id,
        userId: user.id,
      });

      expect(result.data).toHaveLength(0);
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException when step does not exist', async () => {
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

      await expect(
        getServiceFlowStepDependenciesUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: randomUUID(),
          userId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        getServiceFlowStepDependenciesUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: randomUUID(),
          userId: user.id,
        }),
      ).rejects.toThrow('Passo não encontrado');
    });
  });
});

