import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { UpdateCustomerServiceFlowFinancialEntryUseCase } from './update-customer-service-flow-financial-entry.useCase';
import { Sequelize } from 'sequelize-typescript';
import CustomerServiceFlowFinancialEntry from '../../../../../../database/models/customer-service-flow-financial-entry.model';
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
import { createCustomer } from '../../../../../../../tests/factories/customer.factory';
import { createCustomerServiceFlow } from '../../../../../../../tests/factories/customer-service-flow.factory';
import { randomUUID } from 'node:crypto';

describe('UpdateCustomerServiceFlowFinancialEntryUseCase', () => {
  let module: TestingModule;
  let updateFinancialEntryUseCase: UpdateCustomerServiceFlowFinancialEntryUseCase;
  let sequelize: Sequelize;
  let financialEntryModel: typeof CustomerServiceFlowFinancialEntry;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    updateFinancialEntryUseCase = module.get<UpdateCustomerServiceFlowFinancialEntryUseCase>(
      UpdateCustomerServiceFlowFinancialEntryUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    financialEntryModel = sequelize.models
      .CustomerServiceFlowFinancialEntry as typeof CustomerServiceFlowFinancialEntry;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update amount and description (partial update)', async () => {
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
        amount: '1000.00',
        currency: 'BRL',
        entryDate: '2026-01-15',
        description: null,
        reference: null,
      });

      const result = await updateFinancialEntryUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        entryId: entry.id,
        userId: user.id,
        amount: 2500.75,
        description: 'Atualizado',
      });

      expect(result.id).toBe(entry.id);
      expect(result.type).toBe('revenue');
      expect(Number(result.amount)).toBe(2500.75);
      expect(result.currency).toBe('BRL');
      expect(result.entryDate).toBe('2026-01-15');
      expect(result.description).toBe('Atualizado');
      expect(result.reference).toBeNull();

      const updated = await financialEntryModel.findByPk(entry.id);
      expect(updated?.amount).toBe('2500.75');
      expect(updated?.description).toBe('Atualizado');
    });

    it('should update type, currency and entryDate and normalize currency to uppercase', async () => {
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
        amount: '300.00',
        currency: 'brl',
        entryDate: '2026-01-01',
        description: 'Old',
        reference: 'REF-1',
      });

      const result = await updateFinancialEntryUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        entryId: entry.id,
        userId: user.id,
        type: 'cost',
        currency: 'usd',
        entryDate: '2026-02-20',
      });

      expect(result.type).toBe('cost');
      expect(result.currency).toBe('USD');
      expect(result.entryDate).toBe('2026-02-20');
      expect(result.description).toBe('Old');
      expect(result.reference).toBe('REF-1');

      const updated = await financialEntryModel.findByPk(entry.id);
      expect(updated?.type).toBe('cost');
      expect(updated?.currency).toBe('USD');
      expect(updated?.entryDate).toBe('2026-02-20');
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
        updateFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: randomUUID(),
          customerServiceFlowId: customerServiceFlow.id,
          entryId: entry.id,
          userId: user.id,
          amount: 200,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        updateFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: randomUUID(),
          customerServiceFlowId: customerServiceFlow.id,
          entryId: entry.id,
          userId: user.id,
          amount: 200,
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
        type: 'revenue',
        amount: '100.00',
        currency: 'BRL',
        entryDate: '2026-02-11',
      });

      await expect(
        updateFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: randomUUID(),
          entryId: entry.id,
          userId: user.id,
          amount: 200,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        updateFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: randomUUID(),
          entryId: entry.id,
          userId: user.id,
          amount: 200,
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
        updateFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: customerServiceFlow.id,
          entryId: randomUUID(),
          userId: user.id,
          amount: 200,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        updateFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: customerServiceFlow.id,
          entryId: randomUUID(),
          userId: user.id,
          amount: 200,
        }),
      ).rejects.toThrow('Lançamento financeiro não encontrado');
    });

    it('should throw BadRequestException when type is invalid', async () => {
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
        amount: '100.00',
        currency: 'BRL',
        entryDate: '2026-02-11',
      });

      await expect(
        updateFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: customerServiceFlow.id,
          entryId: entry.id,
          userId: user.id,
          type: 'invalid',
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        updateFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: customerServiceFlow.id,
          entryId: entry.id,
          userId: user.id,
          type: 'invalid',
        }),
      ).rejects.toThrow('Tipo inválido. Use: revenue, cost');
    });

    it('should throw BadRequestException when entryDate format is invalid', async () => {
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
        amount: '100.00',
        currency: 'BRL',
        entryDate: '2026-02-11',
      });

      await expect(
        updateFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: customerServiceFlow.id,
          entryId: entry.id,
          userId: user.id,
          entryDate: '11/02/2026',
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        updateFinancialEntryUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: customerServiceFlow.id,
          entryId: entry.id,
          userId: user.id,
          entryDate: '11/02/2026',
        }),
      ).rejects.toThrow(
        'Data do lançamento deve estar no formato YYYY-MM-DD',
      );
    });
  });
});
