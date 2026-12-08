import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { ReorderServiceFlowStepsUseCase } from './reorder-service-flow-steps.useCase';
import { CreateServiceFlowStepUseCase } from './create-service-flow-step.useCase';
import { LexorankService } from '../../services/lexorank.service';
import { Sequelize } from 'sequelize-typescript';
import ServiceFlowStep from '../../../../../../database/models/service-flow-step.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import {
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { createServiceFlow } from '../../../../../../../tests/factories/service-flow.factory';
import { randomUUID } from 'node:crypto';

describe('ReorderServiceFlowStepsUseCase', () => {
  let module: TestingModule;
  let reorderServiceFlowStepsUseCase: ReorderServiceFlowStepsUseCase;
  let sequelize: Sequelize;
  let serviceFlowStepModel: typeof ServiceFlowStep;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        ReorderServiceFlowStepsUseCase,
        CreateServiceFlowStepUseCase,
        GetCurrentMemberUseCase,
        LexorankService,
      ],
    })
      .compile();

    reorderServiceFlowStepsUseCase = module.get<ReorderServiceFlowStepsUseCase>(
      ReorderServiceFlowStepsUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    serviceFlowStepModel = sequelize.models.ServiceFlowStep as typeof ServiceFlowStep;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should reorder steps', async () => {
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

      // Create steps using the use case to get valid lexoranks
      const createStepUseCase = module.get<CreateServiceFlowStepUseCase>(
        CreateServiceFlowStepUseCase,
      );
      const step1 = await createStepUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        name: 'Step 1',
        createdByUserId: user.id,
      });

      const step2 = await createStepUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        name: 'Step 2',
        createdByUserId: user.id,
      });

      const step3 = await createStepUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        name: 'Step 3',
        createdByUserId: user.id,
      });

      // Reorder: step3, step1, step2
      await reorderServiceFlowStepsUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepIds: [step3.id, step1.id, step2.id],
        updatedByUserId: user.id,
      });

      const steps = await serviceFlowStepModel.findAll({
        where: {
          serviceFlowId: serviceFlow.id,
        },
        order: [['lexorank', 'ASC']],
      });

      expect(steps[0].id).toBe(step3.id);
      expect(steps[1].id).toBe(step1.id);
      expect(steps[2].id).toBe(step2.id);
    });

    it('should handle empty array', async () => {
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
        reorderServiceFlowStepsUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepIds: [],
          updatedByUserId: user.id,
        }),
      ).resolves.not.toThrow();
    });
  });

  describe('Error Cases', () => {
    it('should throw BadRequestException when step does not belong to service flow', async () => {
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

      const createStepUseCase = module.get<CreateServiceFlowStepUseCase>(
        CreateServiceFlowStepUseCase,
      );
      const step = await createStepUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        name: 'Step 1',
        createdByUserId: user.id,
      });

      await expect(
        reorderServiceFlowStepsUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepIds: [step.id, randomUUID()],
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        reorderServiceFlowStepsUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepIds: [step.id, randomUUID()],
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow(
        'Um ou mais passos não pertencem a este fluxo de serviço',
      );
    });

    it('should throw BadRequestException when there are duplicate IDs', async () => {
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

      const createStepUseCase = module.get<CreateServiceFlowStepUseCase>(
        CreateServiceFlowStepUseCase,
      );
      const step1 = await createStepUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        name: 'Step 1',
        createdByUserId: user.id,
      });

      const step2 = await createStepUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        name: 'Step 2',
        createdByUserId: user.id,
      });

      // Use step1.id twice to create duplicate
      await expect(
        reorderServiceFlowStepsUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepIds: [step1.id, step1.id, step2.id],
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        reorderServiceFlowStepsUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepIds: [step1.id, step1.id, step2.id],
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow('Não é permitido ter IDs duplicados na ordem');
    });
  });
});

