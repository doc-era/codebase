import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { UpdateServiceFlowUseCase } from './update-service-flow.useCase';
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

describe('UpdateServiceFlowUseCase', () => {
  let module: TestingModule;
  let updateServiceFlowUseCase: UpdateServiceFlowUseCase;
  let sequelize: Sequelize;
  let serviceFlowModel: typeof ServiceFlow;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    updateServiceFlowUseCase = module.get<UpdateServiceFlowUseCase>(
      UpdateServiceFlowUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    serviceFlowModel = sequelize.models.ServiceFlow as typeof ServiceFlow;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update service flow name', async () => {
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
          name: 'Old Name',
          createdByMemberId: member.id,
        },
      });

      const result = await updateServiceFlowUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        name: 'New Name',
        updatedByUserId: user.id,
      });

      expect(result.name).toBe('New Name');
      expect(result.id).toBe(serviceFlow.id);

      const updatedFlow = await serviceFlowModel.findByPk(serviceFlow.id);
      expect(updatedFlow?.name).toBe('New Name');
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
          name: 'Old Name',
          description: 'Old Description',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      const result = await updateServiceFlowUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        name: 'New Name',
        description: 'New Description',
        isActive: false,
        updatedByUserId: user.id,
      });

      expect(result.name).toBe('New Name');
      expect(result.description).toBe('New Description');
      expect(result.isActive).toBe(false);

      const updatedFlow = await serviceFlowModel.findByPk(serviceFlow.id);
      expect(updatedFlow?.name).toBe('New Name');
      expect(updatedFlow?.description).toBe('New Description');
      expect(updatedFlow?.isActive).toBe(false);
    });

    it('should update only provided fields', async () => {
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
          name: 'Original Name',
          description: 'Original Description',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      const result = await updateServiceFlowUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        name: 'Updated Name',
        updatedByUserId: user.id,
      });

      expect(result.name).toBe('Updated Name');
      expect(result.description).toBe('Original Description');
      expect(result.isActive).toBe(true);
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
        updateServiceFlowUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: randomUUID(),
          name: 'New Name',
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        updateServiceFlowUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: randomUUID(),
          name: 'New Name',
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow('Fluxo de serviço não encontrado');
    });
  });
});

