import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { UpdateServiceFlowStepUseCase } from './update-service-flow-step.useCase';
import { Sequelize } from 'sequelize-typescript';
import ServiceFlowStep from '../../../../../../database/models/service-flow-step.model';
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
import { randomUUID } from 'node:crypto';

describe('UpdateServiceFlowStepUseCase', () => {
  let module: TestingModule;
  let updateServiceFlowStepUseCase: UpdateServiceFlowStepUseCase;
  let sequelize: Sequelize;
  let serviceFlowStepModel: typeof ServiceFlowStep;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    updateServiceFlowStepUseCase = module.get<UpdateServiceFlowStepUseCase>(
      UpdateServiceFlowStepUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    serviceFlowStepModel = sequelize.models.ServiceFlowStep as typeof ServiceFlowStep;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update step name', async () => {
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
          name: 'Old Name',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });

      const result = await updateServiceFlowStepUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step.id,
        name: 'New Name',
        updatedByUserId: user.id,
      });

      expect(result.name).toBe('New Name');
      expect(result.id).toBe(step.id);

      const updatedStep = await serviceFlowStepModel.findByPk(step.id);
      expect(updatedStep?.name).toBe('New Name');
    });

    it('should update multiple fields', async () => {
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
          name: 'Old Name',
          description: 'Old Description',
          isActive: true,
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });

      const result = await updateServiceFlowStepUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step.id,
        name: 'New Name',
        description: 'New Description',
        isActive: false,
        updatedByUserId: user.id,
      });

      expect(result.name).toBe('New Name');
      expect(result.description).toBe('New Description');
      expect(result.isActive).toBe(false);

      const updatedStep = await serviceFlowStepModel.findByPk(step.id);
      expect(updatedStep?.name).toBe('New Name');
      expect(updatedStep?.description).toBe('New Description');
      expect(updatedStep?.isActive).toBe(false);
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
        updateServiceFlowStepUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: randomUUID(),
          stepId: randomUUID(),
          name: 'New Name',
          updatedByUserId: user.id,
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

      await expect(
        updateServiceFlowStepUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: randomUUID(),
          name: 'New Name',
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        updateServiceFlowStepUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: randomUUID(),
          name: 'New Name',
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow('Passo não encontrado');
    });
  });
});

