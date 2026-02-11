import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { CreateCustomerServiceFlowFinancialEntryUseCase } from './create-customer-service-flow-financial-entry.useCase';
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

describe('CreateCustomerServiceFlowFinancialEntryUseCase', () => {
  let module: TestingModule;
  let createFinancialEntryUseCase: CreateCustomerServiceFlowFinancialEntryUseCase;
  let sequelize: Sequelize;
  let financialEntryModel: typeof CustomerServiceFlowFinancialEntry;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    createFinancialEntryUseCase = module.get<CreateCustomerServiceFlowFinancialEntryUseCase>(
      CreateCustomerServiceFlowFinancialEntryUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    financialEntryModel = sequelize.models
      .CustomerServiceFlowFinancialEntry as typeof CustomerServiceFlowFinancialEntry;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create a revenue financial entry', async () => {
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

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        userId: user.id,
        type: 'revenue',
        amount: 1500.5,
        currency: 'BRL',
        entryDate: '2026-02-11',
      };

      const result = await createFinancialEntryUseCase.execute(params);

      expect(result).toMatchObject({
        type: 'revenue',
        currency: 'BRL',
        entryDate: '2026-02-11',
        description: null,
        reference: null,
      });
      expect(Number(result.amount)).toBe(1500.5);
      expect(result.id).toBeDefined();
      expect(result.createdAt).toBeDefined();
      expect(result.updatedAt).toBeDefined();

      const entry = await financialEntryModel.findByPk(result.id);
      expect(entry).toBeDefined();
      expect(entry?.customerServiceFlowId).toBe(customerServiceFlow.id);
      expect(entry?.type).toBe('revenue');
      expect(Number(entry?.amount)).toBe(1500.5);
      expect(entry?.currency).toBe('BRL');
      expect(entry?.entryDate).toBe('2026-02-11');
    });

    it('should create a cost entry with description and reference', async () => {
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

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        userId: user.id,
        type: 'cost',
        amount: 300,
        currency: 'usd',
        entryDate: '2026-01-15',
        description: 'Consultoria',
        reference: 'INV-2026-001',
      };

      const result = await createFinancialEntryUseCase.execute(params);

      expect(result).toMatchObject({
        type: 'cost',
        currency: 'USD',
        entryDate: '2026-01-15',
        description: 'Consultoria',
        reference: 'INV-2026-001',
      });
      expect(Number(result.amount)).toBe(300);

      const entry = await financialEntryModel.findByPk(result.id);
      expect(entry?.currency).toBe('USD');
      expect(entry?.description).toBe('Consultoria');
      expect(entry?.reference).toBe('INV-2026-001');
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

      const params = {
        organizationId: organization.id,
        customerId: randomUUID(),
        customerServiceFlowId: customerServiceFlow.id,
        userId: user.id,
        type: 'revenue',
        amount: 100,
        currency: 'BRL',
        entryDate: '2026-02-11',
      };

      await expect(createFinancialEntryUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
      await expect(createFinancialEntryUseCase.execute(params)).rejects.toThrow(
        'Cliente não encontrado',
      );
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

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: randomUUID(),
        userId: user.id,
        type: 'revenue',
        amount: 100,
        currency: 'BRL',
        entryDate: '2026-02-11',
      };

      await expect(createFinancialEntryUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
      await expect(createFinancialEntryUseCase.execute(params)).rejects.toThrow(
        'Contratação de serviço não encontrada',
      );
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

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        userId: user.id,
        type: 'invalid_type',
        amount: 100,
        currency: 'BRL',
        entryDate: '2026-02-11',
      };

      await expect(createFinancialEntryUseCase.execute(params)).rejects.toThrow(
        BadRequestException,
      );
      await expect(createFinancialEntryUseCase.execute(params)).rejects.toThrow(
        'Tipo inválido. Use: revenue, cost',
      );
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

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        userId: user.id,
        type: 'revenue',
        amount: 100,
        currency: 'BRL',
        entryDate: '11/02/2026',
      };

      await expect(createFinancialEntryUseCase.execute(params)).rejects.toThrow(
        BadRequestException,
      );
      await expect(createFinancialEntryUseCase.execute(params)).rejects.toThrow(
        'Data do lançamento deve estar no formato YYYY-MM-DD',
      );
    });
  });
});
