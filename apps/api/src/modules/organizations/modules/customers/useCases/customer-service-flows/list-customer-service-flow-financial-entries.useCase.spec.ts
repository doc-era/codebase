import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { ListCustomerServiceFlowFinancialEntriesUseCase } from './list-customer-service-flow-financial-entries.useCase';
import { Sequelize } from 'sequelize-typescript';
import CustomerServiceFlowFinancialEntry from '../../../../../../database/models/customer-service-flow-financial-entry.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { NotFoundException } from '@nestjs/common';
import { createServiceFlow } from '../../../../../../../tests/factories/service-flow.factory';
import { createServiceFlowStep } from '../../../../../../../tests/factories/service-flow-step.factory';
import { createCustomer } from '../../../../../../../tests/factories/customer.factory';
import { createCustomerServiceFlow } from '../../../../../../../tests/factories/customer-service-flow.factory';
import { randomUUID } from 'node:crypto';

describe('ListCustomerServiceFlowFinancialEntriesUseCase', () => {
  let module: TestingModule;
  let listFinancialEntriesUseCase: ListCustomerServiceFlowFinancialEntriesUseCase;
  let sequelize: Sequelize;
  let financialEntryModel: typeof CustomerServiceFlowFinancialEntry;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        ListCustomerServiceFlowFinancialEntriesUseCase,
        GetCurrentMemberUseCase,
      ],
    }).compile();

    listFinancialEntriesUseCase =
      module.get<ListCustomerServiceFlowFinancialEntriesUseCase>(
        ListCustomerServiceFlowFinancialEntriesUseCase,
      );
    sequelize = module.get<Sequelize>(Sequelize);
    financialEntryModel = sequelize.models
      .CustomerServiceFlowFinancialEntry as typeof CustomerServiceFlowFinancialEntry;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should return empty array when flow has no entries', async () => {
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

      const result = await listFinancialEntriesUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        userId: user.id,
      });

      expect(result).toEqual([]);
    });

    it('should return entries ordered by entry_date DESC, created_at DESC', async () => {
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

      const entry1 = await financialEntryModel.create({
        customerServiceFlowId: customerServiceFlow.id,
        type: 'revenue',
        amount: '1000.00',
        currency: 'BRL',
        entryDate: '2026-01-10',
      });

      const entry2 = await financialEntryModel.create({
        customerServiceFlowId: customerServiceFlow.id,
        type: 'cost',
        amount: '200.00',
        currency: 'USD',
        entryDate: '2026-02-01',
      });

      const entry3 = await financialEntryModel.create({
        customerServiceFlowId: customerServiceFlow.id,
        type: 'revenue',
        amount: '500.00',
        currency: 'BRL',
        entryDate: '2026-02-01',
      });

      // entry2 and entry3 share entry_date, so created_at breaks the tie.
      // Inserts in the same millisecond would tie again; pin it explicitly.
      await financialEntryModel.sequelize!.query(
        `UPDATE ${financialEntryModel.getTableName() as string}
         SET created_at = CASE id
           WHEN :entry2 THEN '2026-02-01T10:00:00Z'::timestamptz
           WHEN :entry3 THEN '2026-02-01T11:00:00Z'::timestamptz
         END
         WHERE id IN (:entry2, :entry3)`,
        { replacements: { entry2: entry2.id, entry3: entry3.id } },
      );

      const result = await listFinancialEntriesUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        userId: user.id,
      });

      expect(result).toHaveLength(3);
      expect(result[0].id).toBe(entry3.id);
      expect(result[0].entryDate).toBe('2026-02-01');
      expect(result[1].id).toBe(entry2.id);
      expect(result[1].entryDate).toBe('2026-02-01');
      expect(result[2].id).toBe(entry1.id);
      expect(result[2].entryDate).toBe('2026-01-10');
      result.forEach((e) => {
        expect(e).toMatchObject({
          id: expect.any(String),
          type: expect.any(String),
          amount: expect.any(String),
          currency: expect.any(String),
          entryDate: expect.any(String),
          createdAt: expect.any(Date),
          updatedAt: expect.any(Date),
        });
      });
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

      await expect(
        listFinancialEntriesUseCase.execute({
          organizationId: organization.id,
          customerId: randomUUID(),
          customerServiceFlowId: customerServiceFlow.id,
          userId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        listFinancialEntriesUseCase.execute({
          organizationId: organization.id,
          customerId: randomUUID(),
          customerServiceFlowId: customerServiceFlow.id,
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

      await expect(
        listFinancialEntriesUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: randomUUID(),
          userId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        listFinancialEntriesUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: randomUUID(),
          userId: user.id,
        }),
      ).rejects.toThrow('Contratação de serviço não encontrada');
    });
  });
});
