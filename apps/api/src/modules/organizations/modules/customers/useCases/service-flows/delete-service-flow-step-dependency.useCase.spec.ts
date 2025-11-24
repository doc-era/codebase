import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { DeleteServiceFlowStepDependencyUseCase } from './delete-service-flow-step-dependency.useCase';
import { Sequelize } from 'sequelize-typescript';
import ServiceFlowStepDependency from '../../../../../../database/models/service-flow-step-dependency.model';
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

describe('DeleteServiceFlowStepDependencyUseCase', () => {
  let module: TestingModule;
  let deleteServiceFlowStepDependencyUseCase: DeleteServiceFlowStepDependencyUseCase;
  let sequelize: Sequelize;
  let serviceFlowStepDependencyModel: typeof ServiceFlowStepDependency;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    deleteServiceFlowStepDependencyUseCase = module.get<
      DeleteServiceFlowStepDependencyUseCase
    >(DeleteServiceFlowStepDependencyUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    serviceFlowStepDependencyModel =
      sequelize.models.ServiceFlowStepDependency as typeof ServiceFlowStepDependency;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should delete dependency', async () => {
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

      const dependency = await createServiceFlowStepDependency({
        data: {
          stepId: step2.id,
          dependsOnStepId: step1.id,
        },
      });

      await deleteServiceFlowStepDependencyUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step2.id,
        dependencyId: dependency.id,
        deletedByUserId: user.id,
      });

      const deletedDep = await serviceFlowStepDependencyModel.findByPk(
        dependency.id,
      );
      expect(deletedDep).toBeNull();
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException when dependency does not exist', async () => {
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

      await expect(
        deleteServiceFlowStepDependencyUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: step.id,
          dependencyId: randomUUID(),
          deletedByUserId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        deleteServiceFlowStepDependencyUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: step.id,
          dependencyId: randomUUID(),
          deletedByUserId: user.id,
        }),
      ).rejects.toThrow('Dependência não encontrada');
    });
  });
});

