import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { DeleteServiceFlowUseCase } from './delete-service-flow.useCase';
import { Sequelize } from 'sequelize-typescript';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { NotFoundException } from '@nestjs/common';
import { MockEventsModule } from '../../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../../events/events.module';
import { createServiceFlow } from '../../../../../../../tests/factories/service-flow.factory';
import { randomUUID } from 'node:crypto';

describe('DeleteServiceFlowUseCase', () => {
  let module: TestingModule;
  let deleteServiceFlowUseCase: DeleteServiceFlowUseCase;
  let sequelize: Sequelize;
  let serviceFlowModel: typeof ServiceFlow;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    deleteServiceFlowUseCase = module.get<DeleteServiceFlowUseCase>(
      DeleteServiceFlowUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    serviceFlowModel = sequelize.models.ServiceFlow as typeof ServiceFlow;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should soft delete service flow', async () => {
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

      await deleteServiceFlowUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        deletedByUserId: user.id,
      });

      // Verify soft delete
      const deletedFlow = await serviceFlowModel.scope('withDeleted').findByPk(
        serviceFlow.id,
      );
      expect(deletedFlow?.deletedAt).not.toBeNull();

      // Verify it's not returned in default scope
      const flow = await serviceFlowModel.findByPk(serviceFlow.id);
      expect(flow).toBeNull();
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
        deleteServiceFlowUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: randomUUID(),
          deletedByUserId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        deleteServiceFlowUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: randomUUID(),
          deletedByUserId: user.id,
        }),
      ).rejects.toThrow('Fluxo de serviço não encontrado');
    });
  });
});

