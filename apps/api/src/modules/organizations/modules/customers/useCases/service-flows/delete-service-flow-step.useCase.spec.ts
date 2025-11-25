import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { DeleteServiceFlowStepUseCase } from './delete-service-flow-step.useCase';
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

describe('DeleteServiceFlowStepUseCase', () => {
  let module: TestingModule;
  let deleteServiceFlowStepUseCase: DeleteServiceFlowStepUseCase;
  let sequelize: Sequelize;
  let serviceFlowStepModel: typeof ServiceFlowStep;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    deleteServiceFlowStepUseCase = module.get<DeleteServiceFlowStepUseCase>(
      DeleteServiceFlowStepUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    serviceFlowStepModel = sequelize.models.ServiceFlowStep as typeof ServiceFlowStep;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should soft delete step', async () => {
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

      await deleteServiceFlowStepUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step.id,
        deletedByUserId: user.id,
      });

      const deletedStep = await serviceFlowStepModel.scope('withDeleted').findByPk(
        step.id,
      );
      expect(deletedStep?.deletedAt).not.toBeNull();

      const stepResult = await serviceFlowStepModel.findByPk(step.id);
      expect(stepResult).toBeNull();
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
        deleteServiceFlowStepUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: randomUUID(),
          deletedByUserId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        deleteServiceFlowStepUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: randomUUID(),
          deletedByUserId: user.id,
        }),
      ).rejects.toThrow('Passo não encontrado');
    });
  });
});

