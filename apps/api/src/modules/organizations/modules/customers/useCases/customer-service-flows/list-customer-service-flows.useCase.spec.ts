import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { ListCustomerServiceFlowsUseCase } from './list-customer-service-flows.useCase';
import { Sequelize } from 'sequelize-typescript';
import CustomerServiceFlow from '../../../../../../database/models/customer-service-flow.model';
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
import { createCustomer } from '../../../../../../../tests/factories/customer.factory';
import { createCustomerServiceFlow } from '../../../../../../../tests/factories/customer-service-flow.factory';
import { randomUUID } from 'node:crypto';

describe('ListCustomerServiceFlowsUseCase', () => {
  let module: TestingModule;
  let listCustomerServiceFlowsUseCase: ListCustomerServiceFlowsUseCase;
  let sequelize: Sequelize;
  let customerServiceFlowModel: typeof CustomerServiceFlow;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    listCustomerServiceFlowsUseCase = module.get<ListCustomerServiceFlowsUseCase>(
      ListCustomerServiceFlowsUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    customerServiceFlowModel =
      sequelize.models.CustomerServiceFlow as typeof CustomerServiceFlow;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list customer service flows with pagination', async () => {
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

      const customer = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Test Customer',
          createdByMemberId: member.id,
        },
      });

      const serviceFlow1 = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Service Flow 1',
          createdByMemberId: member.id,
        },
      });

      const serviceFlow2 = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Service Flow 2',
          createdByMemberId: member.id,
        },
      });

      const step1 = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow1.id,
          name: 'Step 1',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });

      await createCustomerServiceFlow({
        data: {
          customerId: customer.id,
          serviceFlowId: serviceFlow1.id,
          name: 'Flow 1',
          currentStepId: step1.id,
        },
      });

      await createCustomerServiceFlow({
        data: {
          customerId: customer.id,
          serviceFlowId: serviceFlow2.id,
          name: 'Flow 2',
          currentStepId: null,
        },
      });

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        userId: user.id,
        page: 1,
        limit: 10,
      };

      const result = await listCustomerServiceFlowsUseCase.execute(params);

      expect(result.data).toHaveLength(2);
      expect(result.pagination).toMatchObject({
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
      });
      expect(result.data[0].name).toBe('Flow 2'); // Most recent first
      expect(result.data[1].name).toBe('Flow 1');
    });

    it('should paginate results correctly', async () => {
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

      const customer = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Test Customer',
          createdByMemberId: member.id,
        },
      });

      const serviceFlow = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Service Flow',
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

      // Create 5 flows
      for (let i = 1; i <= 5; i++) {
        await createCustomerServiceFlow({
          data: {
            customerId: customer.id,
            serviceFlowId: serviceFlow.id,
            name: `Flow ${i}`,
            currentStepId: step1.id,
          },
        });
      }

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        userId: user.id,
        page: 1,
        limit: 2,
      };

      const result = await listCustomerServiceFlowsUseCase.execute(params);

      expect(result.data).toHaveLength(2);
      expect(result.pagination).toMatchObject({
        page: 1,
        limit: 2,
        total: 5,
        totalPages: 3,
      });
    });

    it('should return empty list when customer has no service flows', async () => {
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

      const customer = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Test Customer',
          createdByMemberId: member.id,
        },
      });

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        userId: user.id,
      };

      const result = await listCustomerServiceFlowsUseCase.execute(params);

      expect(result.data).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException when customer does not exist', async () => {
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

      const params = {
        organizationId: organization.id,
        customerId: randomUUID(),
        userId: user.id,
      };

      await expect(
        listCustomerServiceFlowsUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
      await expect(
        listCustomerServiceFlowsUseCase.execute(params),
      ).rejects.toThrow('Cliente não encontrado');
    });
  });
});

