import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { DeleteCustomerServiceFlowFinancialEntryUseCase } from './delete-customer-service-flow-financial-entry.useCase';
import { Sequelize } from 'sequelize-typescript';
import CustomerServiceFlowFinancialEntry from '../../../../../../database/models/customer-service-flow-financial-entry.model';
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

describe('DeleteCustomerServiceFlowFinancialEntryUseCase', () => {
  let module: TestingModule;
  let deleteFinancialEntryUseCase: DeleteCustomerServiceFlowFinancialEntryUseCase;
  let sequelize: Sequelize;
  let financialEntryModel: typeof CustomerServiceFlowFinancialEntry;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    deleteFinancialEntryUseCase = module.get<DeleteCustomerServiceFlowFinancialEntryUseCase>(
      DeleteCustomerServiceFlowFinancialEntryUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    financialEntryModel = sequelize.models
      .CustomerServiceFlowFinancialEntry as typeof CustomerServiceFlowFinancialEntry;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should delete a financial entry', async () => {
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

      const customerServiceFlow = await createCustomerServiceFlow({
        data: {
          customerId: customer.id,
          serviceFlowId: serviceFlow.id,
          name: 'Flow',
          currentStepId: step1.id,
        },
      });

      const entry = await financialEntryModel.create({
        customerServiceFlowId: customerServiceFlow.id,
        type: 'revenue',
        amount: '1500.50',
        currency: 'BRL',
        entryDate: '2026-02-11',
      });

      await deleteFinancialEntryUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        entryId: entry.id,
        userId: user.id,
      });

      const deletedEntry = await financialEntryModel.findByPk(entry.id);
      expect(deletedEntry).toBeNull();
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

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const customer = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Real Customer',
          createdByMemberId: member.id,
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

      const customerServiceFlow = await createCustomerServiceFlow({
        data: {
          customerId: customer.id,
          serviceFlowId: serviceFlow.id,
          name: 'Flow',
          currentStepId: step1.id,
        },
      });

      const entry = await financialEntryModel.create({
        customerServiceFlowId: customerServiceFlow.id,
        type: 'revenue',
        amount: '100.00',
        currency: 'BRL',
        entryDate: '2026-02-11',
      });

      await expect(
        deleteFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: randomUUID(),
          customerServiceFlowId: customerServiceFlow.id,
          entryId: entry.id,
          userId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        deleteFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: randomUUID(),
          customerServiceFlowId: customerServiceFlow.id,
          entryId: entry.id,
          userId: user.id,
        }),
      ).rejects.toThrow('Cliente não encontrado');
    });

    it('should throw NotFoundException when customer service flow does not exist', async () => {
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

      const customerServiceFlow = await createCustomerServiceFlow({
        data: {
          customerId: customer.id,
          serviceFlowId: serviceFlow.id,
          name: 'Flow',
          currentStepId: step1.id,
        },
      });

      const entry = await financialEntryModel.create({
        customerServiceFlowId: customerServiceFlow.id,
        type: 'cost',
        amount: '200.00',
        currency: 'USD',
        entryDate: '2026-01-15',
      });

      await expect(
        deleteFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: randomUUID(),
          entryId: entry.id,
          userId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        deleteFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: randomUUID(),
          entryId: entry.id,
          userId: user.id,
        }),
      ).rejects.toThrow('Contratação de serviço não encontrada');
    });

    it('should throw NotFoundException when financial entry does not exist', async () => {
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

      const customerServiceFlow = await createCustomerServiceFlow({
        data: {
          customerId: customer.id,
          serviceFlowId: serviceFlow.id,
          name: 'Flow',
          currentStepId: step1.id,
        },
      });

      await expect(
        deleteFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: customerServiceFlow.id,
          entryId: randomUUID(),
          userId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        deleteFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: customerServiceFlow.id,
          entryId: randomUUID(),
          userId: user.id,
        }),
      ).rejects.toThrow('Lançamento financeiro não encontrado');
    });
  });
});
