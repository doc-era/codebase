import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { CreateServiceFlowStepDependencyUseCase } from './create-service-flow-step-dependency.useCase';
import { Sequelize } from 'sequelize-typescript';
import ServiceFlowStepDependency from '../../../../../../database/models/service-flow-step-dependency.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { MockEventsModule } from '../../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../../events/events.module';
import { createServiceFlow } from '../../../../../../../tests/factories/service-flow.factory';
import { createServiceFlowStep } from '../../../../../../../tests/factories/service-flow-step.factory';
import { randomUUID } from 'node:crypto';

describe('CreateServiceFlowStepDependencyUseCase', () => {
  let module: TestingModule;
  let createServiceFlowStepDependencyUseCase: CreateServiceFlowStepDependencyUseCase;
  let sequelize: Sequelize;
  let serviceFlowStepDependencyModel: typeof ServiceFlowStepDependency;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    createServiceFlowStepDependencyUseCase =
      module.get<CreateServiceFlowStepDependencyUseCase>(
        CreateServiceFlowStepDependencyUseCase,
      );
    sequelize = module.get<Sequelize>(Sequelize);
    serviceFlowStepDependencyModel = sequelize.models
      .ServiceFlowStepDependency as typeof ServiceFlowStepDependency;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create dependency between steps', async () => {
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

      const result = await createServiceFlowStepDependencyUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step2.id,
        dependsOnStepId: step1.id,
        createdByUserId: user.id,
      });

      expect(result).toMatchObject({
        id: expect.any(String),
        stepId: step2.id,
        dependsOnStepId: step1.id,
      });

      const dependency = await serviceFlowStepDependencyModel.findByPk(
        result.id,
      );
      expect(dependency).toBeDefined();
      expect(dependency?.stepId).toBe(step2.id);
      expect(dependency?.dependsOnStepId).toBe(step1.id);
    });
  });

  describe('Error Cases', () => {
    it('should throw BadRequestException when step depends on itself', async () => {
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
          name: 'Step 1',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });

      await expect(
        createServiceFlowStepDependencyUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: step.id,
          dependsOnStepId: step.id,
          createdByUserId: user.id,
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        createServiceFlowStepDependencyUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: step.id,
          dependsOnStepId: step.id,
          createdByUserId: user.id,
        }),
      ).rejects.toThrow('Um passo não pode depender de si mesmo');
    });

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
        createServiceFlowStepDependencyUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: randomUUID(),
          stepId: randomUUID(),
          dependsOnStepId: randomUUID(),
          createdByUserId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
    });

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

      const step1 = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Step 1',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });

      await expect(
        createServiceFlowStepDependencyUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: randomUUID(),
          dependsOnStepId: step1.id,
          createdByUserId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when dependency already exists', async () => {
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

      await createServiceFlowStepDependencyUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step2.id,
        dependsOnStepId: step1.id,
        createdByUserId: user.id,
      });

      await expect(
        createServiceFlowStepDependencyUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: step2.id,
          dependsOnStepId: step1.id,
          createdByUserId: user.id,
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        createServiceFlowStepDependencyUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: step2.id,
          dependsOnStepId: step1.id,
          createdByUserId: user.id,
        }),
      ).rejects.toThrow('Dependência já existe');
    });
  });
});
