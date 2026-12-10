import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { AuditService } from '../../../../audit/audit.service';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { CustomerDeletedPublisher } from '../events/customer-deleted.publisher';
import { SecurityAlertService } from '../../../../audit/services/security-alert.service';
import { DeleteCustomerUseCase } from './delete-customer.useCase';
import { Sequelize } from 'sequelize-typescript';
import Customer from '../../../../../database/models/customer.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { NotFoundException } from '@nestjs/common';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';
import { randomUUID } from 'node:crypto';
import { createCustomerAccount } from '../../../../../../tests/factories/customerAccount.factory';
import CustomerAccount from '../../../../../database/models/customer-account.model';
import CustomerAccountToken from '../../../../../database/models/customer-account-token.model';
import { createPortalToken } from '../../../../portal/auth/portal-tokens';

describe('DeleteCustomerUseCase', () => {
  let module: TestingModule;
  let deleteCustomerUseCase: DeleteCustomerUseCase;
  let sequelize: Sequelize;
  let customerModel: typeof Customer;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        DeleteCustomerUseCase,
        AuditService,
        GetCurrentMemberUseCase,
        CustomerDeletedPublisher,
        SecurityAlertService,
      ],
    }).compile();

    deleteCustomerUseCase = module.get<DeleteCustomerUseCase>(
      DeleteCustomerUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    customerModel = sequelize.models.Customer as typeof Customer;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should soft delete customer', async () => {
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
          name: 'Customer To Delete',
          createdByMemberId: member.id,
        },
      });

      await deleteCustomerUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        deletedByUserId: user.id,
      });

      // Verify soft delete (deletedAt is set)
      const deletedCustomer = await customerModel
        .unscoped()
        .findByPk(customer.id);
      expect(deletedCustomer?.deletedAt).not.toBeNull();
      expect(deletedCustomer?.deletedAt).toBeInstanceOf(Date);
    });

    it('should soft delete customer with all fields', async () => {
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
          name: 'Complete Customer',
          email: 'complete@example.com',
          phone: '+5511999999999',
          document: '12345678900',
          metadata: { test: 'data' },
          createdByMemberId: member.id,
        },
      });

      await deleteCustomerUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        deletedByUserId: user.id,
      });

      const deletedCustomer = await customerModel
        .unscoped()
        .findByPk(customer.id);
      expect(deletedCustomer?.deletedAt).not.toBeNull();
      // Verify data is preserved
      expect(deletedCustomer?.name).toBe('Complete Customer');
      expect(deletedCustomer?.email).toBe('complete@example.com');
    });
    it('should disable the portal account of the customer and use up its tokens', async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const customer = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Customer With Portal',
          createdByMemberId: member.id,
        },
      });
      const account = await createCustomerAccount({
        organizationId: organization.id,
        customerId: customer.id,
        status: 'active',
      });
      await sequelize.transaction(async (t) => {
        await createPortalToken(account.id, 'reset', 60_000, t);
      });

      await deleteCustomerUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        deletedByUserId: user.id,
      });

      expect((await CustomerAccount.findByPk(account.id))?.status).toBe(
        'disabled',
      );
      expect(
        await CustomerAccountToken.count({
          where: { customerAccountId: account.id, usedAt: null },
        }),
      ).toBe(0);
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

      await expect(
        deleteCustomerUseCase.execute({
          organizationId: organization.id,
          customerId: randomUUID(),
          deletedByUserId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        deleteCustomerUseCase.execute({
          organizationId: organization.id,
          customerId: randomUUID(),
          deletedByUserId: user.id,
        }),
      ).rejects.toThrow('Cliente não encontrado');
    });

    it('should throw NotFoundException when customer belongs to different organization', async () => {
      const organization1 = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user1.id,
        },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization2.id,
          userId: user2.id,
        },
      });

      const customer = await createCustomer({
        data: {
          organizationId: organization1.id,
          name: 'Customer Org1',
          createdByMemberId: member1.id,
        },
      });

      // Try to delete customer from org1 using user from org2
      await expect(
        deleteCustomerUseCase.execute({
          organizationId: organization2.id,
          customerId: customer.id,
          deletedByUserId: user2.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        deleteCustomerUseCase.execute({
          organizationId: organization2.id,
          customerId: customer.id,
          deletedByUserId: user2.id,
        }),
      ).rejects.toThrow('Cliente não encontrado');
    });
  });
});
